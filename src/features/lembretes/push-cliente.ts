"use client";

import { salvarInscricaoPush } from "@/features/lembretes/actions";

/* Ligar as notificações neste aparelho (usado na tela Lembretes e no passo "Ligue os avisos" da tela Hoje). */

export function base64ParaUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function ehIosSemApp() {
  if (typeof navigator === "undefined") return false;
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const instalado = window.matchMedia?.("(display-mode: standalone)").matches || ("standalone" in navigator && (navigator as { standalone?: boolean }).standalone === true);
  return ios && !instalado;
}

export function pushSuportado() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
}

/** Pede a permissão e grava a inscrição. */
export async function ativarPushNesteAparelho(): Promise<{ ok: true; mensagem: string } | { ok: false; erro: string; bloqueado?: boolean }> {
  const permissao = await Notification.requestPermission();
  if (permissao !== "granted") return { ok: false, erro: "Permissão não concedida.", bloqueado: permissao === "denied" };
  const reg = await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ParaUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!) }));
  const r = await salvarInscricaoPush(sub.toJSON());
  return r.ok ? { ok: true, mensagem: r.mensagem ?? "Avisos ligados." } : { ok: false, erro: r.erro ?? "Não foi possível ativar." };
}
