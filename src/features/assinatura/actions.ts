"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";
import { obterPerfil } from "@/lib/auth";
import { hojeISO } from "@/lib/datas";
import { PLANOS } from "@/lib/planos";
import {
  asaasConfigurado,
  atualizarAssinatura,
  atualizarCliente,
  buscarClientePorReferencia,
  cancelarAssinatura as cancelarNoAsaas,
  clienteExiste,
  criarAssinatura,
  criarCliente,
  desligarAvisos,
  ErroAsaas,
  FORMAS_PAGAMENTO,
  linkDePagamento,
  listarPagamentosDaAssinatura,
  obterAssinatura,
  obterPagamento,
  type AsaasPagamento,
} from "@/lib/asaas";
import type { EstadoForm } from "@/components/formulario/tipos";
import { cobrancaPaga, cpfCnpjValido, ehPlanoAssinavel, normalizarCpfCnpj, type PlanoAssinavel } from "./regras";
import { marcarOfertaAplicada, ofertaParaUsar } from "@/features/campanhas/oferta";
import { precoComDesconto } from "@/features/campanhas/regras";

function revalidar() {
  revalidatePath("/assinatura");
  revalidatePath("/perfil");
  revalidatePath("/", "layout");
}

const esquemaAssinar = z.object({
  plano: z.string().refine(ehPlanoAssinavel, "Escolha um plano"),
  cpf_cnpj: z.string().trim().refine(cpfCnpjValido, "CPF ou CNPJ inválido"),
  forma: z.enum(FORMAS_PAGAMENTO, "Escolha Pix ou cartão de crédito"),
});

type ResultadoAssinar = EstadoForm & { linkPagamento?: string };

/** Espelha uma cobrança do Asaas na tabela local (para a página mostrar sem esperar o webhook). */
async function espelharCobranca(
  supabase: Awaited<ReturnType<typeof criarClienteServidor>>,
  profissionalId: string,
  plano: PlanoAssinavel | null,
  p: AsaasPagamento,
) {
  await supabase.from("cobrancas").upsert(
    {
      profissional_id: profissionalId,
      asaas_id: p.id,
      assinatura_id: p.subscription ?? null,
      plano,
      valor: p.value,
      vencimento: p.dueDate,
      status: p.status,
      forma: p.billingType,
      link: linkDePagamento(p),
      pago_em: p.confirmedDate ?? p.paymentDate ?? p.clientPaymentDate ?? null,
    },
    { onConflict: "asaas_id" },
  );
}

function traduzirErro(e: unknown) {
  if (e instanceof ErroAsaas) {
    if (e.status === 401) return "A chave do Asaas não foi aceita. Avise o suporte.";
    return `Pagamento: ${e.message}`;
  }
  return "Não foi possível falar com o serviço de pagamento. Tente de novo em instantes.";
}

/**
 * Cria (ou troca) a assinatura mensal no Asaas e devolve o link da primeira cobrança.
 * A liberação do acesso acontece quando o Asaas avisa que o pagamento foi confirmado (webhook).
 */
export async function assinar(_: EstadoForm, formData: FormData): Promise<ResultadoAssinar> {
  if (!asaasConfigurado()) return { erro: "Pagamento online ainda não está ativo. Fale com o suporte para assinar." };

  const r = esquemaAssinar.safeParse(Object.fromEntries(formData));
  if (!r.success) return { erros: z.flattenError(r.error).fieldErrors, erro: "Confira os campos.", valores: { cpf_cnpj: String(formData.get("cpf_cnpj") ?? "") } };

  const perfil = await obterPerfil();
  if (!perfil) return { erro: "Sessão expirada. Entre de novo." };

  const plano = r.data.plano as PlanoAssinavel;
  const cpfCnpj = normalizarCpfCnpj(r.data.cpf_cnpj);
  const supabase = await criarClienteServidor();
  const hoje = hojeISO();
  const referencia = `${perfil.id}:${plano}`;
  // campanha (06/12/2026): oferta valendo e nunca pagou → a 1ª mensalidade sai com desconto
  // (depois de paga, a assinatura volta ao preço cheio sozinha: features/campanhas/oferta.ts)
  const oferta = await ofertaParaUsar(perfil.id).catch(() => null);
  const valor = oferta ? precoComDesconto(plano, oferta.desconto) : PLANOS[plano].preco;
  const descricao = `Vaguinha · plano ${PLANOS[plano].nome}${oferta ? ` (${oferta.desconto}% off no 1º mês)` : ""}`;

  try {
    // 1) cliente no Asaas (um por profissional). Se o id guardado não existe mais neste Asaas
    //    (ex.: veio da Sandbox antes de ligar a produção), cria/reaproveita outro e esquece a assinatura antiga.
    let customerId = perfil.asaas_customer_id;
    let subscriptionId = perfil.asaas_subscription_id;
    if (customerId && !(await clienteExiste(customerId))) {
      customerId = null;
      subscriptionId = null;
    }
    if (!customerId) {
      const existente = await buscarClientePorReferencia(perfil.id);
      const cliente =
        existente ??
        (await criarCliente({
          name: perfil.nome,
          email: perfil.email,
          cpfCnpj,
          mobilePhone: perfil.telefone?.replace(/^55/, "") ?? null,
          externalReference: perfil.id,
        }));
      customerId = cliente.id;
      if (existente && existente.cpfCnpj !== cpfCnpj) await atualizarCliente(customerId, { cpfCnpj });
    } else if (perfil.cpf_cnpj !== cpfCnpj) {
      await atualizarCliente(customerId, { cpfCnpj });
    }
    // avisos do Asaas desligados antes de criar a cobrança: quem avisa é a Vaguinha (não trava se falhar)
    await desligarAvisos(customerId).catch((e) => console.error("[asaas] desligar avisos", e instanceof Error ? e.message : e));

    // 2) assinatura: troca de valor se já existe uma ativa; senão cria
    let pagamentos: AsaasPagamento[] = [];
    if (subscriptionId) {
      const atual = await obterAssinatura(subscriptionId).catch(() => null);
      if (atual && !atual.deleted && atual.status === "ACTIVE") {
        await atualizarAssinatura(subscriptionId, {
          value: valor,
          description: descricao,
          externalReference: referencia,
          billingType: r.data.forma,
        });
      } else {
        subscriptionId = null;
      }
    }
    if (!subscriptionId) {
      const nova = await criarAssinatura({
        customer: customerId,
        value: valor,
        nextDueDate: hoje,
        description: descricao,
        externalReference: referencia,
        billingType: r.data.forma,
      });
      subscriptionId = nova.id;
    }
    pagamentos = await listarPagamentosDaAssinatura(subscriptionId);

    // 3) guarda no perfil e espelha as cobranças
    const { error } = await supabase
      .from("profiles")
      .update({ asaas_customer_id: customerId, asaas_subscription_id: subscriptionId, plano_assinado: plano, cpf_cnpj: cpfCnpj })
      .eq("id", perfil.id);
    if (error) return { erro: `Não foi possível salvar a assinatura: ${error.message}` };

    for (const p of pagamentos) await espelharCobranca(supabase, perfil.id, plano, p);
    if (oferta) await marcarOfertaAplicada(perfil.id, plano).catch((e) => console.error("[oferta] marcar aplicada", e));

    const pendente = pagamentos
      .filter((p) => p.status === "PENDING" || p.status === "OVERDUE")
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

    revalidar();
    return {
      ok: true,
      mensagem: pendente ? "Assinatura criada! Agora é só pagar a primeira mensalidade." : "Assinatura atualizada.",
      linkPagamento: pendente ? (linkDePagamento(pendente) ?? undefined) : undefined,
    };
  } catch (e) {
    return { erro: traduzirErro(e) };
  }
}

/** Cancela a assinatura no Asaas. O acesso continua até a validade já paga. */
export async function cancelarAssinatura(): Promise<EstadoForm> {
  const perfil = await obterPerfil();
  if (!perfil) return { erro: "Sessão expirada. Entre de novo." };
  if (!perfil.asaas_subscription_id) return { erro: "Você não tem uma assinatura ativa." };

  try {
    await cancelarNoAsaas(perfil.asaas_subscription_id);
  } catch (e) {
    if (!(e instanceof ErroAsaas && e.status === 404)) return { erro: traduzirErro(e) };
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("profiles").update({ asaas_subscription_id: null, plano_assinado: null }).eq("id", perfil.id);
  if (error) return { erro: `Não foi possível salvar: ${error.message}` };

  revalidar();
  return {
    ok: true,
    mensagem: perfil.ativa_ate ? `Assinatura cancelada. Seu acesso continua até a data já paga.` : "Assinatura cancelada.",
  };
}

/**
 * A mensalidade já foi paga? (a tela do Pix pergunta de tempos em tempos). Só responde sobre cobrança da própria
 * profissional: a busca na tabela passa pela RLS. Quem libera o acesso continua sendo o webhook do Asaas.
 */
export async function situacaoDaMensalidade(asaasId: string): Promise<{ paga: boolean }> {
  const perfil = await obterPerfil();
  if (!perfil || !asaasConfigurado()) return { paga: false };
  const supabase = await criarClienteServidor();
  const { data: cobranca } = await supabase.from("cobrancas").select("status, plano").eq("asaas_id", asaasId).maybeSingle();
  if (!cobranca) return { paga: false };
  if (cobrancaPaga(cobranca.status)) return { paga: true };
  try {
    const p = await obterPagamento(asaasId);
    if (!cobrancaPaga(p.status)) return { paga: false };
    await espelharCobranca(supabase, perfil.id, cobranca.plano, p);
    revalidar();
    return { paga: true };
  } catch {
    return { paga: false };
  }
}

/** Busca no Asaas o estado atual das cobranças (botão "Atualizar" na página). */
export async function sincronizarCobrancas(): Promise<EstadoForm> {
  const perfil = await obterPerfil();
  if (!perfil) return { erro: "Sessão expirada. Entre de novo." };
  if (!perfil.asaas_subscription_id || !asaasConfigurado()) return { ok: true };

  try {
    const pagamentos = await listarPagamentosDaAssinatura(perfil.asaas_subscription_id);
    const supabase = await criarClienteServidor();
    for (const p of pagamentos) await espelharCobranca(supabase, perfil.id, perfil.plano_assinado, p);
    revalidar();
    return { ok: true, mensagem: "Cobranças atualizadas." };
  } catch (e) {
    return { erro: traduzirErro(e) };
  }
}
