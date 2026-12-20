import "server-only";
import { headers } from "next/headers";

/**
 * Limite de tentativas para formulários públicos (agendamento online, cadastro, login, recuperar senha).
 * Fica na memória do servidor: o painel roda num único processo na VPS (PM2, sem cluster), então basta.
 * Se um dia rodar em vários processos, trocar por um contador no banco.
 */

const registros = new Map<string, number[]>();
let ultimaLimpeza = Date.now();

export const AVISO_LIMITE = "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.";

/** IP de quem fez o pedido. O nginx grava o IP real em X-Real-IP (o X-Forwarded-For pode vir forjado). */
export async function ipDoPedido(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") || (h.get("x-forwarded-for") ?? "").split(",").pop()?.trim() || "desconhecido";
}

/**
 * Conta uma tentativa para `chave` e diz se ainda está dentro do limite
 * (no máximo `maximo` tentativas a cada `minutos`). Devolve false quando passou do limite.
 */
export function dentroDoLimite(chave: string, maximo: number, minutos: number): boolean {
  const agora = Date.now();
  const janela = minutos * 60_000;
  limparDeVezEmQuando(agora);

  const recentes = (registros.get(chave) ?? []).filter((t) => agora - t < janela);
  if (recentes.length >= maximo) {
    registros.set(chave, recentes);
    return false;
  }
  recentes.push(agora);
  registros.set(chave, recentes);
  return true;
}

/** A cada 10 min, joga fora o que tem mais de 2 h (nenhum limite usa janela maior). */
function limparDeVezEmQuando(agora: number) {
  if (agora - ultimaLimpeza < 10 * 60_000) return;
  ultimaLimpeza = agora;
  for (const [chave, tempos] of registros) {
    const vivos = tempos.filter((t) => agora - t < 2 * 60 * 60_000);
    if (vivos.length) registros.set(chave, vivos);
    else registros.delete(chave);
  }
}
