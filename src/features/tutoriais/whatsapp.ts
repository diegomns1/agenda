import { URL_APP } from "@/lib/constantes";
import { PLANOS } from "@/lib/planos";
import { videoPara, type Celular, type Tutorial } from "./conteudo";

/*
 * Tutorial em formato de mensagem de WhatsApp (27/11/2026), para o Diego mandar com um toque pela Central.
 * Usa os mesmos passos da tela Tutoriais (features/tutoriais/conteudo.ts): mudou lá, muda aqui junto.
 * Tutorial com vídeo do Android e do iPhone (28/11/2026): o Diego escolhe o celular na hora de mandar.
 */

const ehMp4 = (url: string | null): url is string => !!url && /\.mp4(\?|$)/i.test(url);

/** Vídeo que dá para mandar como vídeo no WhatsApp (MP4 publicado no site). YouTube e outros vão como link no texto. */
export function videoDoTutorial(t: Tutorial, celular: Celular = "android"): string | null {
  const url = videoPara(t, celular);
  return ehMp4(url) ? url : null;
}

/** O tutorial tem um vídeo diferente para cada celular? (aí a Central pergunta qual mandar) */
export function temVideoPorCelular(t: Tutorial): boolean {
  return ehMp4(t.video) && ehMp4(t.videoIphone ?? null);
}

export function textoDoTutorial(t: Tutorial, celular: Celular = "android"): string {
  const partes = [`📘 *${t.titulo}*`, t.resumo];
  if (t.plano) partes.push(`_Disponível a partir do plano ${PLANOS[t.plano].nome}._`);
  partes.push(t.passos.map((p, i) => `${i + 1}. ${p}`).join("\n"));
  const video = videoPara(t, celular);
  if (video && !ehMp4(video)) partes.push(`🎥 Vídeo: ${video}`);
  if (t.acao) partes.push(`👉 ${t.acao.rotulo}: ${URL_APP}${t.acao.href}`);
  partes.push("Qualquer dúvida, é só me chamar aqui.");
  return partes.join("\n\n");
}
