import { NOME_APP, URL_APP } from "@/lib/constantes";
import { formatarDataISO } from "@/lib/datas";
import { EMAIL_CONTATO } from "@/lib/legal";
import { formatarPreco, PLANOS, type Plano } from "@/lib/planos";
import type { Email } from "@/lib/email";

/* Modelos de e-mail do app, em português. HTML simples (tabelas + estilos inline) para
   abrir bem no Gmail, Outlook e no celular. Textos de pessoas (nome, motivo) são escapados. */

const VINHO = "#702D50";
const CREME = "#FCF6F1";

function esc(texto: string) {
  return texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

type Partes = {
  para: string;
  assunto: string;
  /** Linha que aparece ao lado do assunto na caixa de entrada (não aparece no corpo). */
  previa?: string;
  titulo: string;
  saudacao?: string;
  paragrafos: string[];
  botao?: { texto: string; url: string };
  observacao?: string;
};

function montar(p: Partes): Email {
  const logo = `${URL_APP}/icons/icon-192.png`;
  const paragrafosHtml = p.paragrafos.map((t) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#1F1F23">${esc(t)}</p>`).join("");
  const botaoHtml = p.botao
    ? `<p style="margin:24px 0"><a href="${p.botao.url}" style="display:inline-block;background:${VINHO};color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 28px;border-radius:999px">${esc(p.botao.texto)}</a></p>`
    : "";
  const obsHtml = p.observacao ? `<p style="margin:18px 0 0;font-size:13px;line-height:1.5;color:#6b6b73">${esc(p.observacao)}</p>` : "";

  const previaHtml = p.previa
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(p.previa)}${"&#8204;&nbsp;".repeat(40)}</div>`
    : "";

  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:${CREME};font-family:Nunito,Segoe UI,Arial,sans-serif">
${previaHtml}
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${CREME};padding:28px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden">
<tr><td style="padding:22px 28px 0;text-align:left">
  <img src="${logo}" width="40" height="40" alt="" style="vertical-align:middle;border-radius:10px"> <span style="font-size:20px;font-weight:800;color:${VINHO};vertical-align:middle;margin-left:6px">${NOME_APP}</span>
</td></tr>
<tr><td style="padding:22px 28px 8px">
  <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:${VINHO}">${esc(p.titulo)}</h1>
  ${p.saudacao ? `<p style="margin:0 0 14px;font-size:16px;color:#1F1F23">${esc(p.saudacao)}</p>` : ""}
  ${paragrafosHtml}
  ${botaoHtml}
  ${obsHtml}
</td></tr>
<tr><td style="padding:18px 28px 26px;font-size:12px;line-height:1.5;color:#8a8a92;border-top:1px solid #f0e6ea">
  Você recebeu este e-mail porque tem uma conta no ${NOME_APP}. Dúvidas: <a href="mailto:${EMAIL_CONTATO}" style="color:${VINHO}">${EMAIL_CONTATO}</a><br>
  <a href="${URL_APP}/privacidade" style="color:#8a8a92">Política de Privacidade</a> · <a href="${URL_APP}/termos" style="color:#8a8a92">Termos de Uso</a>
</td></tr>
</table>
</td></tr></table></body></html>`;

  const texto = [
    p.titulo,
    "",
    p.saudacao ?? "",
    ...p.paragrafos,
    p.botao ? `${p.botao.texto}: ${p.botao.url}` : "",
    p.observacao ?? "",
    "",
    `${NOME_APP} · ${URL_APP} · Dúvidas: ${EMAIL_CONTATO}`,
  ]
    .filter((l, i, arr) => !(l === "" && arr[i - 1] === ""))
    .join("\n");

  return { para: p.para, assunto: p.assunto, html, texto };
}

function primeiroNome(nome: string) {
  return nome.trim().split(/\s+/)[0] || "";
}

// ---------------------------------------------------------------------------

/** Para a profissional, logo após o cadastro. */
export function emailCadastroRecebido(para: string, nome: string): Email {
  return montar({
    para,
    assunto: `Recebemos seu cadastro no ${NOME_APP}`,
    previa: "Falta só a liberação da conta. Enquanto isso, separe seus serviços e valores.",
    titulo: "Cadastro recebido",
    saudacao: `Oi, ${primeiroNome(nome)}!`,
    paragrafos: [
      "Uma pessoa confere cada conta antes de liberar o acesso, para o Vaguinha ter só profissionais de verdade. Quando a sua estiver pronta, chega outro e-mail com o link para entrar, e os 14 dias grátis começam nesse dia.",
      "Para ganhar tempo, separe a lista dos seus serviços com valor e duração, e a sua logo. É a primeira coisa que o painel vai pedir.",
    ],
    botao: { texto: "Ver a situação da conta", url: `${URL_APP}/login` },
  });
}

/** Para o administrador: alguém novo se cadastrou. */
export function emailNovoCadastroAdmin(
  para: string,
  dados: { nome: string; email: string; telefone: string | null },
  automatica = false,
): Email {
  return montar({
    para,
    assunto: automatica ? `Novo cadastro: ${dados.nome}` : `Novo cadastro aguardando aprovação: ${dados.nome}`,
    titulo: "Novo cadastro no Vaguinha",
    paragrafos: [
      `Nome: ${dados.nome}`,
      `E-mail: ${dados.email}`,
      `WhatsApp: ${dados.telefone ?? "não informado"}`,
      ...(automatica
        ? ["O teste grátis libera sozinho quando a pessoa entra no painel. Se for cadastro falso, recuse ou suspenda no Admin."]
        : []),
    ],
    botao: { texto: "Abrir o Admin", url: `${URL_APP}/admin` },
  });
}

/** Conta aprovada (ou reativada depois de suspensa). `fimDoTeste`: data final do teste grátis, se começou agora. */
export function emailContaAprovada(para: string, nome: string, reativacao = false, fimDoTeste: string | null = null): Email {
  return montar({
    para,
    assunto: reativacao ? `Sua conta no ${NOME_APP} foi reativada` : `Sua conta no ${NOME_APP} está liberada`,
    previa: reativacao
      ? "Sua agenda, clientes e serviços continuam onde estavam."
      : fimDoTeste
        ? `Teste grátis até ${formatarDataISO(fimDoTeste)}. Primeiro passo: cadastrar seus serviços.`
        : "Primeiro passo: cadastrar seus serviços.",
    titulo: reativacao ? "Conta reativada" : "Sua conta está liberada",
    saudacao: `Oi, ${primeiroNome(nome)}!`,
    paragrafos: reativacao
      ? ["Seu acesso ao Vaguinha está liberado de novo. Sua agenda, clientes e serviços continuam onde estavam."]
      : [
          ...(fimDoTeste ? [`Seu teste grátis vai até ${formatarDataISO(fimDoTeste)}, com a agenda, os clientes e os serviços.`] : []),
          "O primeiro passo é cadastrar seus serviços com valor e duração. Com isso, a agenda já sabe quanto tempo reservar em cada horário e o seu link mostra os preços certos.",
          "No celular, abra o painel, toque em Compartilhar (iPhone) ou no menu ⋮ (Android) e escolha Adicionar à tela de início. O Vaguinha vira um app e passa a avisar dos horários.",
        ],
    botao: reativacao ? { texto: "Abrir o painel", url: `${URL_APP}/login` } : { texto: "Cadastrar meus serviços", url: `${URL_APP}/servicos` },
  });
}

/** Cadastro recusado. */
export function emailContaRecusada(para: string, nome: string, motivo: string | null): Email {
  return montar({
    para,
    assunto: `Sobre seu cadastro no ${NOME_APP}`,
    titulo: "Não foi possível aprovar seu cadastro",
    saudacao: `Oi, ${primeiroNome(nome)}.`,
    paragrafos: [
      "Analisamos seu cadastro e, neste momento, não conseguimos aprovar a conta.",
      ...(motivo ? [`Motivo: ${motivo}`] : []),
      "Se acha que houve um engano ou quer mais informações, responda este e-mail que a gente conversa.",
    ],
  });
}

/** Conta suspensa. */
export function emailContaSuspensa(para: string, nome: string, motivo: string | null): Email {
  return montar({
    para,
    assunto: `Sua conta no ${NOME_APP} foi suspensa`,
    titulo: "Conta suspensa temporariamente",
    saudacao: `Oi, ${primeiroNome(nome)}.`,
    paragrafos: [
      "O acesso à sua agenda foi suspenso. Seus dados continuam guardados e nada foi apagado.",
      ...(motivo ? [`Motivo: ${motivo}`] : []),
      "Para regularizar ou tirar dúvidas, responda este e-mail.",
    ],
  });
}

/** Assinatura perto de vencer (enviado pelo cron, uma vez por data de validade). */
export function emailVencimentoProximo(
  para: string,
  nome: string,
  plano: Plano,
  ativaAte: string,
  diasRestantes: number,
  /** link da mensalidade em aberto (Asaas); sem ele, o botão leva para a página Assinatura */
  linkPagamento: string | null = null,
): Email {
  const quando = diasRestantes <= 0 ? "hoje" : diasRestantes === 1 ? "amanhã" : `em ${diasRestantes} dias`;
  if (plano === "teste") {
    return montar({
      para,
      assunto: `Seu teste grátis do ${NOME_APP} termina ${quando}`,
      previa: `Para continuar, planos a partir de ${formatarPreco(PLANOS.essencial.preco).replace("/mês", "")} por mês. Nada é apagado.`,
      titulo: `Seu teste grátis termina ${quando}`,
      saudacao: `Oi, ${primeiroNome(nome)}!`,
      paragrafos: [
        `O teste vale até ${formatarDataISO(ativaAte)}. Depois disso a agenda fica em espera até você escolher um plano. Clientes, serviços e horários continuam guardados.`,
        `Os planos começam em ${formatarPreco(PLANOS.essencial.preco).replace("/mês", "")} por mês, por Pix ou cartão de crédito, sem fidelidade.`,
        `Essencial (${formatarPreco(PLANOS.essencial.preco)}): agenda, clientes e serviços. Profissional (${formatarPreco(PLANOS.profissional.preco)}): mais o link de agendamento e os lembretes. Premium (${formatarPreco(PLANOS.premium.preco)}): mais o lembrete automático pelo seu WhatsApp, o assistente de IA, os stories e o relatório do mês.`,
      ],
      botao: { texto: "Escolher meu plano", url: `${URL_APP}/assinatura` },
    });
  }
  return montar({
    para,
    assunto: `Sua assinatura do ${NOME_APP} vence ${quando}`,
    titulo: `Sua assinatura vence ${quando}`,
    saudacao: `Oi, ${primeiroNome(nome)}!`,
    paragrafos: [
      `Seu plano ${PLANOS[plano].nome} vale até ${formatarDataISO(ativaAte)}. Depois dessa data a agenda fica em espera até a renovação (nada é apagado).`,
      linkPagamento
        ? "O botão abaixo abre a sua mensalidade para pagar por Pix ou cartão de crédito. Ela também fica na página Assinatura do painel."
        : "Para renovar, abra a página Assinatura no painel e pague a mensalidade por Pix ou cartão de crédito. Se preferir, responda este e-mail.",
    ],
    botao: linkPagamento ? { texto: "Pagar a mensalidade", url: linkPagamento } : { texto: "Renovar agora", url: `${URL_APP}/assinatura` },
    observacao: "Se você já renovou, pode ignorar este aviso.",
  });
}

/** Assinatura venceu sem pagamento (enviado pelo cron no dia seguinte, uma vez por vencimento). */
export function emailAssinaturaVencida(para: string, nome: string, plano: Plano, ativaAte: string, linkPagamento: string | null = null): Email {
  return montar({
    para,
    assunto: `Sua assinatura do ${NOME_APP} venceu`,
    previa: "Sua agenda está em espera. Nada foi apagado: é só pagar a mensalidade para voltar a usar.",
    titulo: "Sua assinatura venceu",
    saudacao: `Oi, ${primeiroNome(nome)}!`,
    paragrafos: [
      `Seu plano ${PLANOS[plano].nome} venceu em ${formatarDataISO(ativaAte)} e a agenda ficou em espera. Seus clientes, serviços e horários continuam guardados.`,
      linkPagamento
        ? "Para voltar a usar, pague a mensalidade pelo botão abaixo, por Pix ou cartão de crédito. Assim que o pagamento é confirmado, a agenda é liberada sozinha."
        : "Para voltar a usar, abra a página Assinatura no painel e pague a mensalidade por Pix ou cartão de crédito. Assim que o pagamento é confirmado, a agenda é liberada sozinha.",
    ],
    botao: linkPagamento ? { texto: "Pagar a mensalidade", url: linkPagamento } : { texto: "Renovar agora", url: `${URL_APP}/assinatura` },
    observacao: "Se você já pagou, pode ignorar este aviso. Se não quer continuar, não precisa fazer nada.",
  });
}

// --------------------------------------------------------------------------- ativação (13/11/2026)

/** 1 dia depois do cadastro, para quem ainda não cadastrou nada (sem WhatsApp no cadastro). */
export function emailAjudaInicio(para: string, nome: string): Email {
  return montar({
    para,
    assunto: "Conseguiu montar sua agenda?",
    previa: "Leva uns 5 minutos: serviços, horários e pronto. Se travar, é só responder este e-mail.",
    titulo: "Bora deixar sua agenda pronta?",
    saudacao: `Oi, ${primeiroNome(nome)}!`,
    paragrafos: [
      "Vi que você criou sua conta no Vaguinha, mas ainda não cadastrou nada. Leva uns 5 minutos: cadastre seus serviços com valor e duração, e já pode marcar o primeiro horário.",
      "Se você usa o Google Agenda, dá para trazer tudo de uma vez em Agenda → Importar agenda.",
      "Travou em alguma parte ou ficou com dúvida? É só responder este e-mail que a gente te ajuda.",
    ],
    botao: { texto: "Abrir minha agenda", url: `${URL_APP}/agenda` },
  });
}

/** No último dia do teste, pedindo o que faltou (sem WhatsApp no cadastro). */
export function emailFeedbackTeste(para: string, nome: string): Email {
  return montar({
    para,
    assunto: "Me conta: o que faltou?",
    previa: "Seu teste grátis termina hoje. Sua opinião ajuda muito a gente a melhorar.",
    titulo: "Seu teste termina hoje",
    saudacao: `Oi, ${primeiroNome(nome)}!`,
    paragrafos: [
      "Seu teste grátis do Vaguinha termina hoje. Posso te pedir 1 minutinho?",
      "O que faltou para a agenda funcionar pra você? Pode ser qualquer coisa: algo que não entendeu, um recurso que faltou, o preço. É só responder este e-mail.",
      "Se quiser continuar, seus clientes, serviços e horários ficam guardados: é só escolher um plano.",
    ],
    botao: { texto: "Ver os planos", url: `${URL_APP}/assinatura` },
  });
}

/** Campanha (06/12/2026): desconto na 1ª mensalidade para quem terminou o teste ou não concluiu o pagamento. */
export function emailOferta(para: string, nome: string, desconto: number, validaAte: string): Email {
  return montar({
    para,
    assunto: `${desconto}% de desconto no seu primeiro mês`,
    previa: `Liberei ${desconto}% no primeiro mês de qualquer plano, até ${validaAte}. Sua conta continua guardada.`,
    titulo: `${desconto}% no primeiro mês, até ${validaAte}`,
    saudacao: `Oi, ${primeiroNome(nome)}!`,
    paragrafos: [
      `Aqui é o Diego, da Vaguinha. Liberei pra você ${desconto}% de desconto na primeira mensalidade de qualquer plano, até ${validaAte}.`,
      `No Essencial, o primeiro mês sai por ${formatarPreco(Math.round(PLANOS.essencial.preco * (100 - desconto)) / 100)}. Depois volta ao valor normal, sem fidelidade: dá para cancelar quando quiser.`,
      "Sua conta e tudo o que você cadastrou continuam guardados. Para usar, é só entrar no painel em Perfil → Assinatura e escolher o plano: o desconto já aparece lá.",
      "Ficou com alguma dúvida? É só responder este e-mail.",
    ],
    botao: { texto: "Usar meu desconto", url: `${URL_APP}/assinatura` },
  });
}

/** Campanha (06/12/2026): ajuda para quem parou de mexer com o teste ainda valendo. */
export function emailAjudaTeste(para: string, nome: string, fimDoTeste: string): Email {
  return montar({
    para,
    assunto: "Ainda dá tempo de deixar sua agenda pronta",
    previa: `Seu teste grátis vai até ${fimDoTeste}. Se travou em alguma parte, a gente te ajuda.`,
    titulo: `Seu teste vai até ${fimDoTeste}`,
    saudacao: `Oi, ${primeiroNome(nome)}!`,
    paragrafos: [
      `Vi que você começou a montar sua agenda no Vaguinha e deu uma pausa. Seu teste grátis vai até ${fimDoTeste}, então ainda dá tempo.`,
      "Na tela Tutoriais tem o passo a passo de cada parte, com vídeo. E se travou em alguma coisa, é só responder este e-mail que a gente te ajuda.",
    ],
    botao: { texto: "Ver os tutoriais", url: `${URL_APP}/tutoriais` },
  });
}
