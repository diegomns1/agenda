import "server-only";
import { atualizarAssinatura } from "@/lib/asaas";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { PLANOS } from "@/lib/planos";
import { cobrancaPaga, ehPlanoAssinavel } from "@/features/assinatura/regras";
import type { OfertaAtiva } from "./regras";

/*
 * Desconto na 1ª mensalidade (campanha "oferta", 06/12/2026). Ver campanhas/regras.ts.
 * A oferta vale enquanto não passou de `valida_ate` e a pessoa nunca pagou nenhuma mensalidade.
 * Lê com a service_role (a tabela ofertas só o servidor escreve; a profissional só vê a dela).
 */

type Admin = ReturnType<typeof criarClienteAdmin>;
export type { OfertaAtiva };

/** A oferta que essa conta pode usar agora (null = não tem, venceu ou já pagou alguma mensalidade). */
export async function ofertaParaUsar(profissionalId: string, admin: Admin = criarClienteAdmin()): Promise<OfertaAtiva | null> {
  const { data: oferta, error } = await admin.from("ofertas").select("desconto, valida_ate, plano, aplicada_em").eq("profissional_id", profissionalId).maybeSingle();
  // sem a migração 0035 a tabela não existe: sem oferta
  if (error || !oferta || new Date(oferta.valida_ate).getTime() <= Date.now()) return null;
  const { data: cobrancas } = await admin.from("cobrancas").select("status").eq("profissional_id", profissionalId);
  if ((cobrancas ?? []).some((c) => cobrancaPaga(c.status))) return null;
  return { desconto: oferta.desconto, validaAte: oferta.valida_ate, planoAplicado: oferta.aplicada_em ? oferta.plano : null };
}

/** Anota que a assinatura foi criada (ou trocada) com o valor com desconto. */
export async function marcarOfertaAplicada(profissionalId: string, plano: string, admin: Admin = criarClienteAdmin()) {
  await admin.from("ofertas").update({ aplicada_em: new Date().toISOString(), plano, restaurada_em: null }).eq("profissional_id", profissionalId);
}

/**
 * Depois da 1ª mensalidade paga com desconto, a assinatura volta ao preço cheio (as próximas cobranças, inclusive a
 * que o Asaas já gerou adiantada, passam a vir com o valor normal). Chamado pelo webhook do Asaas e, de garantia,
 * pelo cron (restaurarPrecosPendentes). Não faz nada se não houve desconto aplicado ou se já voltou.
 */
export async function voltarAoPrecoCheio(profissionalId: string, admin: Admin = criarClienteAdmin()): Promise<boolean> {
  const { data: oferta } = await admin.from("ofertas").select("aplicada_em, restaurada_em").eq("profissional_id", profissionalId).maybeSingle();
  if (!oferta?.aplicada_em || oferta.restaurada_em) return false;
  const { data: perfil } = await admin.from("profiles").select("id, plano_assinado, asaas_subscription_id").eq("id", profissionalId).maybeSingle();
  if (!perfil?.asaas_subscription_id || !ehPlanoAssinavel(perfil.plano_assinado)) return false;
  // só depois de pagar a 1ª mensalidade desta assinatura
  const { data: cobrancas } = await admin.from("cobrancas").select("status").eq("profissional_id", profissionalId).eq("assinatura_id", perfil.asaas_subscription_id);
  if (!(cobrancas ?? []).some((c) => cobrancaPaga(c.status))) return false;

  const plano = perfil.plano_assinado;
  await atualizarAssinatura(perfil.asaas_subscription_id, {
    value: PLANOS[plano].preco,
    description: `Vaguinha · plano ${PLANOS[plano].nome}`,
    externalReference: `${perfil.id}:${plano}`,
  });
  await admin.from("ofertas").update({ restaurada_em: new Date().toISOString() }).eq("profissional_id", profissionalId);
  return true;
}

/** Garantia do cron: desconto aplicado, 1ª mensalidade paga e a assinatura ainda no valor com desconto. */
export async function restaurarPrecosPendentes(admin: Admin = criarClienteAdmin()) {
  const { data, error } = await admin.from("ofertas").select("profissional_id").not("aplicada_em", "is", null).is("restaurada_em", null).limit(100);
  if (error) return { restauradas: 0 };
  let restauradas = 0;
  for (const o of data ?? []) {
    if (await voltarAoPrecoCheio(o.profissional_id, admin).catch((e) => (console.error("[oferta] voltar ao preço cheio", e instanceof Error ? e.message : e), false))) restauradas++;
  }
  return { restauradas };
}

/** Contas com oferta ainda valendo (a limpeza automática não apaga ninguém no meio da oferta). */
export async function contasComOfertaValendo(admin: Admin): Promise<Set<string>> {
  const { data, error } = await admin.from("ofertas").select("profissional_id").gt("valida_ate", new Date().toISOString());
  return new Set(error ? [] : (data ?? []).map((o) => o.profissional_id));
}
