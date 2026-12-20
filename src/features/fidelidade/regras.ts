import { primeiroNome } from "@/lib/texto";

/*
 * Cartão fidelidade digital (20/12/2026, ideia do post da torna.club).
 * Cada atendimento que já terminou e não foi cancelado nem marcado como falta vale 1 selo, a partir da data
 * escolhida pela profissional. Ao completar a meta, a cliente ganha o prêmio; ao usar, a meta sai do saldo
 * (o que sobrar continua valendo). O cálculo fica no banco: fidelidade_calcular (migração 0036).
 * Arquivo sem "server-only": o painel e a página pública usam as mesmas regras.
 */

export const META_MIN = 3;
export const META_MAX = 30;
export const META_PADRAO = 10;
export const MAX_PREMIO = 80;

/** Configuração que as telas precisam (montada no servidor a partir do perfil). */
export type ConfigFidelidade = { ativa: boolean; meta: number; premio: string };

/** O que a agenda precisa para mostrar o presente e mandar o cartão (só das clientes do período aberto). */
export type FidelidadeAgenda = ConfigFidelidade & {
  negocio: string;
  /** cliente_id → selos e link do cartão (sem "https://") */
  clientes: Record<string, { selos: number; link: string }>;
};

export type SituacaoCartao = {
  /** selos que aparecem preenchidos no cartão atual (0 a meta) */
  preenchidos: number;
  faltam: number;
  completo: boolean;
  /** selos além da meta (já valem para o próximo cartão) */
  sobra: number;
};

export function situacaoDoCartao(selos: number, meta: number): SituacaoCartao {
  const s = Math.max(0, Math.floor(selos));
  const completo = s >= meta;
  return {
    preenchidos: Math.min(s, meta),
    faltam: completo ? 0 : meta - s,
    completo,
    sobra: completo ? s - meta : 0,
  };
}

/** Link público do cartão, sem "https://" (fica mais curto na mensagem). */
export function linkDoCartao(urlApp: string, codigo: string) {
  return `${urlApp.replace(/^https?:\/\//, "")}/cartao/${codigo}`;
}

export function textoDoPremio(premio: string) {
  return premio.trim() || "um mimo especial";
}

/**
 * Mensagem do cartão para mandar pelo WhatsApp (botão no painel e aviso automático depois do atendimento).
 * `ganhouAgora` = acabou de sair do atendimento (começa agradecendo a visita).
 */
export function mensagemDoCartao(p: {
  nome: string;
  selos: number;
  meta: number;
  premio: string;
  link: string;
  negocio: string;
  ganhouAgora?: boolean;
}): string {
  const nome = primeiroNome(p.nome) || "tudo bem";
  const premio = textoDoPremio(p.premio);
  const s = situacaoDoCartao(p.selos, p.meta);
  const abertura = p.ganhouAgora ? `Agradeço a visita, ${nome}! 💖` : `Oi, ${nome}! 💖`;
  let meio: string;
  if (s.completo) {
    meio = `Você completou o cartão fidelidade de ${p.negocio}! 🎉\n\nNa próxima visita você ganha: *${premio}* 🎁`;
  } else if (s.faltam === 1) {
    meio = `${p.ganhouAgora ? "Você ganhou mais um selo! " : ""}Falta só *1 selo* no seu cartão fidelidade para ganhar: *${premio}* 🎁`;
  } else {
    meio = `${p.ganhouAgora ? "Você ganhou mais um selo! " : ""}Seu cartão fidelidade está com *${s.preenchidos} de ${p.meta} selos*. Faltam ${s.faltam} para ganhar: *${premio}* 🎁`;
  }
  return `${abertura}\n\n${meio}\n\nVeja seu cartão: ${p.link}`;
}
