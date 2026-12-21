/** Dados usados nos Termos de Uso, na Política de Privacidade e nos e-mails. */

/** Versão vigente dos termos. Mude a data quando o texto mudar de forma relevante. */
export const VERSAO_TERMOS = "2026-12-21"; // 21/12: teste de 14 dias com os recursos do Profissional (20/12: desistência em 7 dias com reembolso (15/11: lembrete automático pelo WhatsApp da profissional (11/11: teste liberado sozinho)))
/** Data da última mudança na Política de Privacidade (não pede novo aceite; 11/11: WhatsApp oficial, IA, Meta). */
export const ATUALIZACAO_PRIVACIDADE = "2026-11-15"; // 15/11: lembrete pelo WhatsApp da profissional

/** E-mail de contato/suporte que aparece nos textos legais e nos e-mails. */
export const EMAIL_CONTATO = process.env.NEXT_PUBLIC_EMAIL_CONTATO ?? "contato@vaguinha.app";

/** Empresa responsável (dados públicos do CNPJ; exigidos para venda pela internet e pela LGPD). */
export const EMPRESA = {
  razaoSocial: "DIG STUDIO CRIATIVO LTDA",
  nomeFantasia: "DIGSTUDIO",
  cnpj: "64.540.250/0001-05",
  endereco: "Rua Adalberto Dias Bogado, 641, Recanto dos Pássaros, Ourinhos/SP, CEP 19915-706",
  cidade: "Ourinhos/SP",
};

/** Quem opera o serviço (aparece nos termos e na política de privacidade). */
export const OPERADOR = `${EMPRESA.razaoSocial} (${EMPRESA.nomeFantasia}), CNPJ ${EMPRESA.cnpj}`;
