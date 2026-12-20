"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obterPerfil } from "@/lib/auth";
import { ehDataISO, hojeISO } from "@/lib/datas";
import { temRecurso } from "@/lib/planos";
import { criarClienteServidor } from "@/lib/supabase/server";
import { valoresDoForm, type EstadoForm } from "@/components/formulario/tipos";
import { MAX_PREMIO, META_MAX, META_MIN } from "./regras";

const esquema = z.object({
  ativa: z.boolean(),
  meta: z.coerce
    .number({ error: "Escolha quantos selos." })
    .int()
    .min(META_MIN, `No mínimo ${META_MIN} selos.`)
    .max(META_MAX, `No máximo ${META_MAX} selos.`),
  premio: z.string().trim().max(MAX_PREMIO, `No máximo ${MAX_PREMIO} letras.`),
  desde: z.string().refine((v) => ehDataISO(v), "Escolha uma data."),
});

function revalidar() {
  revalidatePath("/perfil", "layout");
  revalidatePath("/clientes", "layout");
  revalidatePath("/agenda");
}

/** Tela Perfil → Cartão fidelidade. */
export async function salvarFidelidade(_: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const perfil = await obterPerfil();
  if (!perfil) return { erro: "Sessão expirada. Entre de novo." };
  if (!temRecurso(perfil.plano, "fidelidade")) return { erro: "O cartão fidelidade faz parte do plano Profissional." };

  const valores = valoresDoForm(formData, ["meta", "premio", "desde"]);
  const r = esquema.safeParse({
    ativa: formData.get("ativa") === "on",
    meta: formData.get("meta"),
    premio: formData.get("premio") ?? "",
    desde: formData.get("desde") || hojeISO(),
  });
  if (!r.success) {
    return { erros: z.flattenError(r.error).fieldErrors as Record<string, string[] | undefined>, erro: "Confira os campos destacados.", valores };
  }
  const d = r.data;
  if (d.ativa && !d.premio) return { erros: { premio: ["Escreva o que a cliente ganha."] }, erro: "Confira os campos destacados.", valores };
  if (d.desde > hojeISO()) return { erros: { desde: ["Escolha hoje ou um dia que já passou."] }, erro: "Confira os campos destacados.", valores };

  const supabase = await criarClienteServidor();
  const { error } = await supabase
    .from("profiles")
    .update({ fidelidade_ativa: d.ativa, fidelidade_meta: d.meta, fidelidade_premio: d.premio, fidelidade_desde: d.desde })
    .eq("id", perfil.id);
  if (error) return { erro: "Não foi possível salvar. Tente de novo.", valores };

  revalidar();
  return { ok: true, mensagem: d.ativa ? "Cartão fidelidade ligado!" : "Cartão fidelidade desligado." };
}

/** Selos que a cliente tem agora (pela regra do banco). */
async function selosDa(clienteId: string) {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.rpc("fidelidade_selos", { p_clientes: [clienteId] });
  return data?.[0]?.selos ?? 0;
}

/** +1 ou -1 selo à mão (cartão de papel antigo, atendimento esquecido, engano). */
export async function ajustarSelos(clienteId: string, delta: 1 | -1): Promise<EstadoForm> {
  const perfil = await obterPerfil();
  if (!perfil) return { erro: "Sessão expirada. Entre de novo." };
  if (!temRecurso(perfil.plano, "fidelidade") || !perfil.fidelidade_ativa) return { erro: "Ligue o cartão fidelidade no Perfil." };
  if (delta !== 1 && delta !== -1) return { erro: "Valor inválido." };
  if (delta === -1 && (await selosDa(clienteId)) <= 0) return { erro: "O cartão já está sem selos." };

  const supabase = await criarClienteServidor();
  const { error } = await supabase
    .from("fidelidade_movimentos")
    .insert({ profissional_id: perfil.id, cliente_id: clienteId, tipo: "ajuste", selos: delta });
  if (error) return { erro: "Não foi possível mudar o cartão. Tente de novo." };

  revalidar();
  return { ok: true, mensagem: delta === 1 ? "Selo adicionado." : "Selo removido." };
}

/**
 * A cliente usou o prêmio: tira a meta do saldo. Com `agendamentoId`, esse atendimento (o grátis) não conta selo.
 */
export async function usarPremio(clienteId: string, agendamentoId: string | null = null): Promise<EstadoForm> {
  const perfil = await obterPerfil();
  if (!perfil) return { erro: "Sessão expirada. Entre de novo." };
  if (!temRecurso(perfil.plano, "fidelidade") || !perfil.fidelidade_ativa) return { erro: "Ligue o cartão fidelidade no Perfil." };

  const meta = perfil.fidelidade_meta;
  if ((await selosDa(clienteId)) < meta) return { erro: "O cartão ainda não está completo." };

  const supabase = await criarClienteServidor();
  if (agendamentoId) {
    const { data: a } = await supabase.from("agendamentos").select("id, cliente_id").eq("id", agendamentoId).maybeSingle();
    if (!a || a.cliente_id !== clienteId) return { erro: "Atendimento não encontrado." };
    const { count } = await supabase.from("fidelidade_movimentos").select("id", { count: "exact", head: true }).eq("agendamento_id", agendamentoId);
    if (count) return { erro: "O prêmio já foi usado neste atendimento." };
  }

  const { error } = await supabase
    .from("fidelidade_movimentos")
    .insert({ profissional_id: perfil.id, cliente_id: clienteId, tipo: "premio", selos: -meta, agendamento_id: agendamentoId });
  if (error) return { erro: "Não foi possível registrar o prêmio. Tente de novo." };

  revalidar();
  return { ok: true, mensagem: "Prêmio registrado! O cartão recomeçou. 🎁" };
}

/** Desfaz o último prêmio usado (toque em "Desfazer" logo depois). */
export async function desfazerPremio(clienteId: string): Promise<EstadoForm> {
  const perfil = await obterPerfil();
  if (!perfil) return { erro: "Sessão expirada. Entre de novo." };
  const supabase = await criarClienteServidor();
  const { data: ultimo } = await supabase
    .from("fidelidade_movimentos")
    .select("id")
    .eq("cliente_id", clienteId)
    .eq("tipo", "premio")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!ultimo) return { erro: "Nada para desfazer." };
  const { error } = await supabase.from("fidelidade_movimentos").delete().eq("id", ultimo.id);
  if (error) return { erro: "Não foi possível desfazer." };
  revalidar();
  return { ok: true, mensagem: "Desfeito." };
}
