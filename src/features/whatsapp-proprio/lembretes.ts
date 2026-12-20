import "server-only";
import { formatInTimeZone } from "date-fns-tz";
import { FUSO, URL_APP } from "@/lib/constantes";
import { contaVencida } from "@/lib/datas";
import { temRecurso } from "@/lib/planos";
import type { criarClienteAdmin } from "@/lib/supabase/admin";
import { normalizarTelefone, variacoesCelular } from "@/lib/telefone";
import type { Agendamento, AgendamentoUpdate } from "@/types/database";
import { contextoDoPerfil, modeloDe, montarMensagemDeRetorno, preencher, valoresDoAtendimento, type ContextoMensagem } from "@/features/mensagens/modelos";
import { linkDoCartao, mensagemDoCartao } from "@/features/fidelidade/regras";
import { configurarAvisos, enviarTextoProprio, estadoInstancia, evolutionConfigurada, VERSAO_AVISOS } from "./evolution";
import { MENSAGEM_LEMBRETE_2H, MENSAGEM_LEMBRETE_DIA, URL_AVISOS_EVOLUTION } from "./opcoes";

/*
 * Lembrete automático pelo WhatsApp da própria profissional (Premium), 15/11/2026.
 * Fixo e simples: 1 dia antes e 2 horas antes de cada atendimento, com mensagens padrão (opcoes.ts), sem pedir "sim".
 * Chamado pela tarefa de 5 em 5 min (api/cron/lembretes). Para parecer gente e não disparo:
 *   - só entre 7h e 21h (Brasília);
 *   - no máximo 1 mensagem por profissional a cada rodada (5 min), a de 2 horas primeiro (é a mais urgente);
 *   - "digitando…" de 2 a 5 s antes de cada mensagem;
 *   - atendimento marcado há menos de 1 h espera (a pessoa acabou de combinar).
 * O de 1 dia marca o mesmo check de "avisada" da lista de Lembretes (e não sai se ela já avisou na mão).
 * Se não der (sem telefone, número sem WhatsApp, erro), anota o motivo e o atendimento fica na lista para mandar na mão.
 *
 * Cartão fidelidade (20/12/2026): com o cartão ligado, depois do atendimento (30 min a 12 h depois do fim) sai também
 * "Você ganhou mais um selo", com o link do cartão. Só quando não há lembrete para mandar na rodada.
 *
 * Hora da manutenção (20/12/2026): quem passou do prazo de volta do serviço e não marcou de novo recebe a mensagem
 * "retorno" (editável em Mensagens). Só entre 9h e 19h e só quando a rodada não teve lembrete nem selo.
 */

type Admin = ReturnType<typeof criarClienteAdmin>;

const HORA_INICIO = 7;
const HORA_FIM = 21;
const MAXIMO_POR_DIA = 80;
/** Acabou de ser marcado: espera 1 h antes de lembrar. Depois disso, manda normalmente. */
const ESPERA_DEPOIS_DE_MARCAR_MIN = 60;
/** Aviso de selo: sai entre 30 min e 12 h depois do fim do atendimento. */
const SELO_DEPOIS_MIN = 30;
const SELO_ATE_MIN = 12 * 60;
/** Hora da manutenção: só em horário comercial (é convite, não aviso urgente). */
const RETORNO_HORA_INICIO = 9;
const RETORNO_HORA_FIM = 19;

type Tipo = "dia" | "2h";
/** Janela de cada lembrete: sai quando o atendimento está entre `de` e `ate` minutos à frente. */
const TIPOS: Record<Tipo, { de: number; ate: number; campo: "lembrete_auto_em" | "lembrete_2h_em"; erro: "lembrete_auto_erro" | "lembrete_2h_erro"; modelo: string }> = {
  // 1 dia antes; se já estiver a menos de 3 h, fica só o de 2 horas
  dia: { de: 3 * 60, ate: 24 * 60, campo: "lembrete_auto_em", erro: "lembrete_auto_erro", modelo: MENSAGEM_LEMBRETE_DIA },
  "2h": { de: 30, ate: 2 * 60, campo: "lembrete_2h_em", erro: "lembrete_2h_erro", modelo: MENSAGEM_LEMBRETE_2H },
};

/** Monta a mudança das colunas do tipo (em/erro), com o tipo certo para o Supabase. */
function colunas(tipo: Tipo, v: { em?: string; erro?: string | null }): AgendamentoUpdate {
  const t = TIPOS[tipo];
  const m: Record<string, string | null> = {};
  if (v.em !== undefined) m[t.campo] = v.em;
  if (v.erro !== undefined) m[t.erro] = v.erro;
  return m as AgendamentoUpdate;
}

export function horaDeLembrar(agora = new Date()) {
  const hora = Number(formatInTimeZone(agora, FUSO, "H"));
  return hora >= HORA_INICIO && hora < HORA_FIM;
}

function inicioDoDiaSP(agora: Date) {
  const dia = formatInTimeZone(agora, FUSO, "yyyy-MM-dd");
  // meia-noite em Brasília (UTC-3, sem horário de verão desde 2019)
  return new Date(`${dia}T00:00:00-03:00`).toISOString();
}

const espera = (min: number, max: number) => Math.round(min + Math.random() * (max - min));

export async function rodarLembretesAutomaticos(admin: Admin, agora = new Date()) {
  if (!evolutionConfigurada()) return { enviados: 0, motivo: "Evolution não configurada" };
  if (!horaDeLembrar(agora)) return { enviados: 0, motivo: "fora do horário" };

  const { data: conexoes } = await admin
    .from("whatsapp_conexoes")
    .select("profissional_id, instancia, numero, avisos_versao")
    .eq("estado", "conectado")
    .eq("lembrete_ativo", true);
  if (!conexoes?.length) return { enviados: 0 };

  const ids = conexoes.map((c) => c.profissional_id);
  const { data: perfis } = await admin
    .from("profiles")
    .select("id, plano, status, ativa_ate, nome, nome_negocio, endereco, slug, agendamento_online, fidelidade_ativa, fidelidade_meta, fidelidade_premio, fidelidade_desde, modelos_mensagem, modelo_lembrete, tratamento")
    .in("id", ids);
  const perfilDe = new Map((perfis ?? []).map((p) => [p.id, p]));

  let enviados = 0;
  const falhas: string[] = [];

  await Promise.all(
    conexoes.map(async (c) => {
      const perfil = perfilDe.get(c.profissional_id);
      if (!perfil || perfil.status !== "aprovada" || contaVencida(perfil.ativa_ate)) return;
      // Premium; o admin também (vê o cartão para testar)
      if (!temRecurso(perfil.plano, "lembrete_automatico")) {
        const { data: u } = await admin.auth.admin.getUserById(c.profissional_id);
        if (u?.user?.app_metadata?.role !== "admin") return;
      }

      // limite do dia (os dois tipos juntos)
      const inicioHoje = inicioDoDiaSP(agora);
      const [{ count: dia }, { count: duas }, { count: selos }, { count: retornos }] = await Promise.all([
        admin.from("agendamentos").select("id", { count: "exact", head: true }).eq("profissional_id", c.profissional_id).is("lembrete_auto_erro", null).gte("lembrete_auto_em", inicioHoje),
        admin.from("agendamentos").select("id", { count: "exact", head: true }).eq("profissional_id", c.profissional_id).is("lembrete_2h_erro", null).gte("lembrete_2h_em", inicioHoje),
        admin.from("agendamentos").select("id", { count: "exact", head: true }).eq("profissional_id", c.profissional_id).is("aviso_selo_erro", null).gte("aviso_selo_em", inicioHoje),
        admin.from("agendamentos").select("id", { count: "exact", head: true }).eq("profissional_id", c.profissional_id).is("aviso_retorno_erro", null).gte("aviso_retorno_em", inicioHoje),
      ]);
      if ((dia ?? 0) + (duas ?? 0) + (selos ?? 0) + (retornos ?? 0) >= MAXIMO_POR_DIA) return;

      // conexões criadas antes de avisar respostas: passam a avisar
      if (c.avisos_versao < VERSAO_AVISOS && (await configurarAvisos(c.instancia, URL_AVISOS_EVOLUTION))) {
        await admin.from("whatsapp_conexoes").update({ avisos_versao: VERSAO_AVISOS }).eq("profissional_id", c.profissional_id);
      }

      const proprios = new Set(c.numero ? variacoesCelular(c.numero) : []);
      const contexto = contextoDoPerfil(perfil, URL_APP);

      // o de 2 horas primeiro; 1 mensagem por rodada
      for (const tipo of ["2h", "dia"] as Tipo[]) {
        const t = TIPOS[tipo];
        let q = admin
          .from("agendamentos")
          .select("*")
          .eq("profissional_id", c.profissional_id)
          .eq("tipo", "atendimento")
          .eq("status", "agendado")
          .is(t.campo, null)
          .gt("inicio", new Date(agora.getTime() + t.de * 60_000).toISOString())
          .lte("inicio", new Date(agora.getTime() + t.ate * 60_000).toISOString())
          .order("inicio", { ascending: true })
          .limit(5);
        // o de 1 dia não sai se ela já avisou na mão
        if (tipo === "dia") q = q.is("cliente_avisada_em", null);
        const { data: candidatos } = await q;

        for (const a of (candidatos ?? []) as Agendamento[]) {
          // marcado agora há pouco: deixa para a próxima rodada (não anota nada)
          if (agora.getTime() - new Date(a.created_at).getTime() < ESPERA_DEPOIS_DE_MARCAR_MIN * 60_000) continue;

          let telefone: string | null = null;
          let pediuParar = false;
          if (a.cliente_id) {
            const { data: cli } = await admin.from("clientes").select("telefone, sem_lembrete_auto").eq("id", a.cliente_id).maybeSingle();
            telefone = normalizarTelefone(cli?.telefone);
            pediuParar = Boolean(cli?.sem_lembrete_auto);
          }
          const motivo = !a.cliente_id
            ? "sem cliente cadastrada"
            : pediuParar
              ? "a cliente pediu para não receber"
              : !telefone || !/^55\d{10,11}$/.test(telefone)
                ? "sem telefone"
                : proprios.has(telefone)
                  ? "é o seu próprio número"
                  : null;

          // "reserva" antes de mandar: se duas rodadas se cruzarem, só uma manda
          const { data: reservado } = await admin
            .from("agendamentos")
            .update(colunas(tipo, { em: agora.toISOString(), erro: motivo }))
            .eq("id", a.id)
            .is(t.campo, null)
            .select("id")
            .maybeSingle();
          if (!reservado || motivo) continue;

          const texto = preencher(t.modelo, valoresDoAtendimento(a, contexto));
          const r = await enviarTextoProprio(c.instancia, telefone!, texto, espera(2000, 5000));
          if (r.ok) {
            const quando = new Date().toISOString();
            await admin
              .from("agendamentos")
              .update({ ...colunas(tipo, { em: quando, erro: null }), ...(a.cliente_avisada_em ? {} : { cliente_avisada_em: quando }) })
              .eq("id", a.id);
            enviados++;
          } else {
            await admin.from("agendamentos").update(colunas(tipo, { erro: r.erro ?? "falhou" })).eq("id", a.id);
            falhas.push(r.erro ?? "falhou");
            // caiu a conexão? marca (o aviso de queda chega pelo webhook)
            if ((await estadoInstancia(c.instancia)) !== "open") {
              await admin.from("whatsapp_conexoes").update({ estado: "desconectado", desconectado_em: new Date().toISOString() }).eq("profissional_id", c.profissional_id);
            }
          }
          return; // 1 por rodada
        }
      }

      // 3) nenhum lembrete nesta rodada: aviso de selo do cartão fidelidade
      if (perfil.fidelidade_ativa && perfil.fidelidade_desde && temRecurso(perfil.plano, "fidelidade")) {
        const r = await avisarSelo(admin, c, perfil, proprios, agora);
        if (r === "enviado") enviados++;
        else if (r) falhas.push(r);
        if (r) return; // já usou a rodada
      }

      // 4) nada mais nesta rodada: hora da manutenção
      const r = await avisarRetorno(admin, c, perfil, proprios, contexto, agora);
      if (r === "enviado") enviados++;
      else if (r) falhas.push(r);
    }),
  );

  if (falhas.length) console.error("[lembrete automático] falhas:", falhas.join(", "));
  return { enviados, falhas: falhas.length };
}

type PerfilSelo = {
  id: string;
  nome: string;
  nome_negocio: string | null;
  fidelidade_meta: number;
  fidelidade_premio: string;
  fidelidade_desde: string | null;
};

/**
 * Um aviso de selo por rodada: "Agradeço a visita! Você ganhou mais um selo…" com o link do cartão.
 * Devolve "enviado", o erro do envio, ou null (nada para mandar).
 */
async function avisarSelo(
  admin: Admin,
  c: { profissional_id: string; instancia: string },
  perfil: PerfilSelo,
  proprios: Set<string>,
  agora: Date,
): Promise<string | null> {
  const desde = new Date(`${perfil.fidelidade_desde}T00:00:00-03:00`).toISOString();
  const { data: candidatos } = await admin
    .from("agendamentos")
    .select("*")
    .eq("profissional_id", c.profissional_id)
    .eq("tipo", "atendimento")
    .in("status", ["agendado", "concluido"])
    .not("cliente_id", "is", null)
    .is("aviso_selo_em", null)
    .gte("inicio", desde)
    .lte("fim", new Date(agora.getTime() - SELO_DEPOIS_MIN * 60_000).toISOString())
    .gt("fim", new Date(agora.getTime() - SELO_ATE_MIN * 60_000).toISOString())
    .order("fim", { ascending: true })
    .limit(1);
  const a = (candidatos ?? [])[0] as Agendamento | undefined;
  if (!a?.cliente_id) return null;

  const [{ data: cli }, { count: usouPremio }] = await Promise.all([
    admin.from("clientes").select("nome, telefone, sem_lembrete_auto, cartao_codigo").eq("id", a.cliente_id).maybeSingle(),
    admin.from("fidelidade_movimentos").select("id", { count: "exact", head: true }).eq("agendamento_id", a.id),
  ]);
  const telefone = normalizarTelefone(cli?.telefone);
  const motivo = !cli
    ? "cliente não encontrada"
    : usouPremio
      ? "usou o prêmio neste atendimento"
      : cli.sem_lembrete_auto
        ? "a cliente pediu para não receber"
        : !telefone || !/^55\d{10,11}$/.test(telefone)
          ? "sem telefone"
          : proprios.has(telefone)
            ? "é o seu próprio número"
            : null;

  // reserva (duas rodadas cruzadas: só uma manda)
  const { data: reservado } = await admin
    .from("agendamentos")
    .update({ aviso_selo_em: agora.toISOString(), aviso_selo_erro: motivo })
    .eq("id", a.id)
    .is("aviso_selo_em", null)
    .select("id")
    .maybeSingle();
  if (!reservado || motivo || !cli) return null;

  const { data: saldo } = await admin.rpc("fidelidade_calcular", { p_profissional: perfil.id, p_clientes: [a.cliente_id] });
  const texto = mensagemDoCartao({
    nome: cli.nome,
    selos: saldo?.[0]?.selos ?? 0,
    meta: perfil.fidelidade_meta,
    premio: perfil.fidelidade_premio,
    link: linkDoCartao(URL_APP, cli.cartao_codigo),
    negocio: perfil.nome_negocio?.trim() || perfil.nome,
    ganhouAgora: true,
  });
  const r = await enviarTextoProprio(c.instancia, telefone!, texto, espera(2000, 5000));
  if (r.ok) {
    await admin.from("agendamentos").update({ aviso_selo_em: new Date().toISOString(), aviso_selo_erro: null }).eq("id", a.id);
    return "enviado";
  }
  await admin.from("agendamentos").update({ aviso_selo_erro: r.erro ?? "falhou" }).eq("id", a.id);
  return r.erro ?? "falhou";
}

/**
 * Uma mensagem "Hora da manutenção" por rodada, para quem passou do prazo de volta e não marcou de novo.
 * Quem não pode receber (sem telefone, pediu para parar, número da própria profissional) fica na lista de
 * Lembretes para ela decidir. Devolve "enviado", o erro do envio, ou null (nada para mandar).
 */
async function avisarRetorno(
  admin: Admin,
  c: { profissional_id: string; instancia: string },
  perfil: Parameters<typeof modeloDe>[0],
  proprios: Set<string>,
  contexto: ContextoMensagem,
  agora: Date,
): Promise<string | null> {
  const hora = Number(formatInTimeZone(agora, FUSO, "H"));
  if (hora < RETORNO_HORA_INICIO || hora >= RETORNO_HORA_FIM) return null;

  const { data: lista } = await admin.rpc("retornos_calcular", { p_profissional: c.profissional_id });
  const candidatos = (lista ?? []).filter((r) => !r.aviso_erro).slice(0, 10);
  if (!candidatos.length) return null;

  const { data: clientes } = await admin
    .from("clientes")
    .select("id, sem_lembrete_auto")
    .in("id", candidatos.map((r) => r.cliente_id));
  const pediuParar = new Set((clientes ?? []).filter((x) => x.sem_lembrete_auto).map((x) => x.id));

  for (const r of candidatos) {
    const telefone = normalizarTelefone(r.telefone);
    if (pediuParar.has(r.cliente_id) || !telefone || !/^55\d{10,11}$/.test(telefone) || proprios.has(telefone)) continue;

    // reserva (duas rodadas cruzadas: só uma manda)
    const { data: reservado } = await admin
      .from("agendamentos")
      .update({ aviso_retorno_em: agora.toISOString(), aviso_retorno_erro: null })
      .eq("id", r.agendamento_id)
      .is("aviso_retorno_em", null)
      .select("id")
      .maybeSingle();
    if (!reservado) continue;

    const texto = montarMensagemDeRetorno(modeloDe(perfil, "retorno"), r, contexto);
    const envio = await enviarTextoProprio(c.instancia, telefone, texto, espera(2000, 5000));
    if (envio.ok) {
      await admin.from("agendamentos").update({ aviso_retorno_em: new Date().toISOString() }).eq("id", r.agendamento_id);
      return "enviado";
    }
    await admin.from("agendamentos").update({ aviso_retorno_erro: envio.erro ?? "falhou" }).eq("id", r.agendamento_id);
    return envio.erro ?? "falhou";
  }
  return null;
}
