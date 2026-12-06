import { PLANOS } from "@/lib/planos";
import type { PlanoAssinavel } from "@/features/assinatura/regras";

/*
 * Campanhas do admin (06/12/2026, pedido do Diego):
 *   oferta       — 50% na 1ª mensalidade, válida por 7 dias, para quem terminou o teste sem assinar e para quem
 *                  gerou o pagamento e não pagou. O desconto fica guardado na tabela ofertas (migração 0035) e é
 *                  aplicado no Asaas quando ela assina (features/assinatura/actions.ts). Depois da 1ª mensalidade
 *                  paga, a assinatura volta ao preço cheio sozinha (features/campanhas/oferta.ts).
 *   ajuda_teste  — oferta de ajuda para quem parou de mexer com o teste ainda valendo.
 * WhatsApp por modelo da Meta (texto IGUAL ao cadastrado no WhatsApp Manager) e e-mail.
 */

export const OFERTA = { desconto: 50, dias: 7 } as const;

export type Campanha = "oferta" | "ajuda_teste";

/** Oferta que a conta pode usar agora. planoAplicado = plano em que o desconto já foi lançado no Asaas (null = ainda não). */
export type OfertaAtiva = { desconto: number; validaAte: string; planoAplicado: string | null };
export type CanalCampanha = "whatsapp" | "email";

/** Valor da 1ª mensalidade com o desconto (arredondado em centavos). */
export function precoComDesconto(plano: PlanoAssinavel, desconto: number) {
  return Math.round(PLANOS[plano].preco * (100 - desconto)) / 100;
}

/** Modelos da Meta: {{1}} = primeiro nome, {{2}} = data (dd/mm). Cadastrar no WhatsApp Manager com este texto. */
export const MODELOS_CAMPANHA: Record<Campanha, { nome: string; categoria: string; texto: (nome: string, data: string) => string }> = {
  oferta: {
    nome: "vaguinha_oferta_desconto",
    categoria: "Marketing",
    texto: (nome, data) =>
      `Oi, ${nome}! Aqui é o Diego, da Vaguinha. Liberei pra você 50% de desconto no primeiro mês de qualquer plano, até ${data}. Sua conta e tudo o que você cadastrou continuam guardados. Para usar, é só entrar no painel em Perfil → Assinatura. Quer que eu te ajude?`,
  },
  ajuda_teste: {
    nome: "vaguinha_ajuda_teste",
    categoria: "Marketing",
    texto: (nome, data) =>
      `Oi, ${nome}! Aqui é a Serena, da Vaguinha 😊 Seu teste grátis vai até ${data} e ainda dá tempo de deixar a agenda prontinha. Quer ajuda? Me responde aqui que eu te mando um vídeo curto com o passo a passo.`,
  },
};
