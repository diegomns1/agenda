import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";
import { URL_SITE } from "@/lib/constantes";
import type { Celular } from "@/features/tutoriais/conteudo";

/*
 * Vídeos que a Serena manda sozinha no WhatsApp (21/11/2026; um de cada celular desde 28/11/2026).
 * O arquivo fica em public/site/videos/ e é servido pelo site (www.vaguinha.app/site/videos/...), que não pede login:
 * a Meta busca o vídeo nesse endereço na hora de entregar. Tem de ser MP4 (H.264 + AAC) com até 16 MB.
 * Vídeo cujo arquivo não existe não sai: a Serena recebe um aviso e explica em texto.
 * Os mesmos vídeos aparecem na tela Tutoriais (features/tutoriais/conteudo.ts).
 */

export type AssuntoVideo = "instalar" | "conectar_whatsapp";

export type VideoSerena = {
  /** caminho dentro de public/ */
  arquivo: string;
  url: string;
  legenda: string;
  /** como aparece na Central e no histórico que a Serena lê (é por ele que ela sabe que já mandou) */
  registro: string;
};

const NOME_CELULAR: Record<Celular, string> = { android: "Android", iphone: "iPhone" };

function video(arquivo: string, assunto: string, celular: Celular): VideoSerena {
  return {
    arquivo: `site/videos/${arquivo}`,
    url: `${URL_SITE}/site/videos/${arquivo}`,
    legenda: `${assunto} (${NOME_CELULAR[celular]})`,
    registro: `🎥 Vídeo: ${assunto[0].toLowerCase()}${assunto.slice(1)} (${NOME_CELULAR[celular]})`,
  };
}

export const VIDEOS: Record<AssuntoVideo, Record<Celular, VideoSerena>> = {
  instalar: {
    android: video("instalar-app.mp4", "Como colocar o Vaguinha na tela do celular", "android"),
    iphone: video("instalar-app-iphone.mp4", "Como colocar o Vaguinha na tela do celular", "iphone"),
  },
  conectar_whatsapp: {
    android: video("conectar-whatsapp-android.mp4", "Como conectar o seu WhatsApp para o lembrete automático", "android"),
    iphone: video("conectar-whatsapp-iphone.mp4", "Como conectar o seu WhatsApp para o lembrete automático", "iphone"),
  },
};

const existe = new Map<string, boolean>();

/** O vídeo está publicado? (olha cada arquivo uma vez por processo) */
export function videoDisponivel(v: VideoSerena) {
  if (!existe.has(v.arquivo)) existe.set(v.arquivo, existsSync(path.join(process.cwd(), "public", v.arquivo)));
  return existe.get(v.arquivo)!;
}

/** Tem pelo menos um vídeo publicado? (senão a ferramenta nem aparece para a Serena) */
export function algumVideoDisponivel() {
  return Object.values(VIDEOS).some((porCelular) => Object.values(porCelular).some(videoDisponivel));
}
