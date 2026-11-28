"use server";

import { obterPerfil, obterUsuario } from "@/lib/auth";
import { URL_APP } from "@/lib/constantes";
import { emailDoAdmin, enviarEmail } from "@/lib/email";
import { EMAIL_CONTATO } from "@/lib/legal";

/*
 * Pedido de exclusão da conta pela própria profissional (28/11/2026). A Google Play exige que dê para pedir
 * isso de dentro do app. É um pedido, não a exclusão na hora: chega por e-mail para o admin, que apaga pela
 * tela da conta no admin (lá a assinatura do Asaas é cancelada antes). Prazo: até 30 dias, como diz
 * /exclusao-de-dados. A profissional recebe a confirmação no e-mail dela.
 */

const escapar = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function pedirExclusaoDaConta(): Promise<{ ok: boolean; mensagem: string }> {
  const [usuario, perfil] = await Promise.all([obterUsuario(), obterPerfil()]);
  if (!usuario || !perfil) return { ok: false, mensagem: "Entre na sua conta para pedir a exclusão." };

  const email = perfil.email ?? usuario.email ?? null;
  const quando = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const linkAdmin = `${URL_APP}/admin/contas/${perfil.id}`;
  const linhas = [
    `${perfil.nome} pediu para apagar a conta do Vaguinha (pelo Perfil, em ${quando}).`,
    `E-mail da conta: ${email ?? "(sem e-mail)"}`,
    `Plano: ${perfil.plano}`,
    `Conta no admin: ${linkAdmin}`,
    "Prazo: até 30 dias. Lá: suspender a conta e depois Excluir (a assinatura do Asaas é cancelada antes).",
  ];

  const r = await enviarEmail({
    para: emailDoAdmin() ?? EMAIL_CONTATO,
    assunto: `Pedido de exclusão de conta: ${perfil.nome}`,
    texto: linhas.join("\n"),
    html: linhas.map((l) => `<p>${escapar(l)}</p>`).join(""),
    responderPara: email ?? undefined,
  });
  if (!r.enviado) {
    return { ok: false, mensagem: `Não consegui enviar o pedido agora. Tente de novo ou escreva para ${EMAIL_CONTATO} pedindo a exclusão.` };
  }

  if (email) {
    const texto = [
      `Oi, ${perfil.nome}!`,
      "Recebemos o seu pedido para apagar a sua conta do Vaguinha. Em até 30 dias apagamos a conta, a agenda, os clientes, os serviços e as conversas, e avisamos por aqui.",
      "Registros de pagamento podem ser guardados pelo prazo que a lei exige.",
      "Se foi engano, é só responder este e-mail.",
    ];
    await enviarEmail({
      para: email,
      assunto: "Recebemos o seu pedido para apagar a conta",
      texto: texto.join("\n\n"),
      html: texto.map((l) => `<p>${escapar(l)}</p>`).join(""),
      responderPara: EMAIL_CONTATO,
    });
  }

  return { ok: true, mensagem: "Pedido enviado. Apagamos a conta e os dados em até 30 dias e avisamos no seu e-mail." };
}
