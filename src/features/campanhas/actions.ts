"use server";

import { revalidatePath } from "next/cache";
import { ehAdmin, obterUsuario } from "@/lib/auth";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { enviarEmail } from "@/lib/email";
import { formatarData, formatarDataISO } from "@/lib/datas";
import { normalizarTelefone } from "@/lib/telefone";
import { primeiroNome } from "@/lib/texto";
import { emailAjudaTeste, emailOferta } from "@/features/emails/modelos";
import { jaRecebeu, registrarEnvio, registrarNaCentral } from "@/features/ativacao/enviar";
import { enviarModelo, saudeDoEnvio, statusDoModelo } from "@/features/whatsapp/meta";
import { MODELOS_CAMPANHA, OFERTA, type Campanha, type CanalCampanha } from "./regras";

/*
 * Botões de campanha do admin (06/12/2026). O cliente manda as contas em pedaços (POR_VEZ) para não estourar o
 * tempo do servidor, e mostra o andamento. Cada conta recebe cada campanha uma vez por canal.
 * Oferta: a validade (7 dias) conta da mensagem; se ela recebe pelo outro canal depois, a validade é renovada.
 */

const POR_VEZ = 20;
/** o Resend aceita ~2 envios por segundo: uma pausa entre um e-mail e outro */
const PAUSA_EMAIL_MS = 650;
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function exigirAdmin() {
  if (!ehAdmin(await obterUsuario())) throw new Error("Só o admin pode fazer isso.");
  return criarClienteAdmin();
}

/** Situação dos modelos da campanha no WhatsApp Manager (APPROVED, PENDING, REJECTED... ou null se não existe). */
export async function situacaoDosModelos(): Promise<Record<Campanha, string | null>> {
  await exigirAdmin();
  const [oferta, ajuda] = await Promise.all([
    statusDoModelo(MODELOS_CAMPANHA.oferta.nome).catch(() => null),
    statusDoModelo(MODELOS_CAMPANHA.ajuda_teste.nome).catch(() => null),
  ]);
  return { oferta, ajuda_teste: ajuda };
}

export type ResultadoCampanha = { enviadas: number; puladas: number; falhas: number; erro?: string };

export async function mandarCampanha(campanha: Campanha, canal: CanalCampanha, ids: string[]): Promise<ResultadoCampanha> {
  const admin = await exigirAdmin();
  const escolhidas = [...new Set(ids)].slice(0, POR_VEZ);
  const r: ResultadoCampanha = { enviadas: 0, puladas: 0, falhas: 0 };
  if (!escolhidas.length) return r;

  if (canal === "whatsapp") {
    const saude = await saudeDoEnvio();
    if (saude?.bloqueado) return { ...r, erro: `a Meta está bloqueando as mensagens prontas (${saude.motivos[0] ?? "a conta não pode iniciar conversas"})` };
  }

  const { data: contas } = await admin.from("profiles").select("id, nome, email, telefone, plano, ativa_ate, status").in("id", escolhidas).eq("status", "aprovada");
  for (const p of contas ?? []) {
    // uma vez por canal
    if (await jaRecebeu(admin, p.id, campanha, canal)) {
      r.puladas++;
      continue;
    }
    const nome = primeiroNome(p.nome) || "tudo bem";
    const validaAte = new Date(Date.now() + OFERTA.dias * 86_400_000);
    // a data que vai na mensagem: fim da oferta, ou fim do teste (ajuda)
    const data =
      campanha === "oferta" ? formatarData(validaAte, "dd/MM") : p.ativa_ate ? formatarDataISO(p.ativa_ate, "dd/MM") : null;
    if (!data) {
      r.puladas++;
      continue;
    }

    let ok = false;
    if (canal === "whatsapp") {
      const numero = normalizarTelefone(p.telefone);
      if (!numero) {
        r.puladas++;
        continue;
      }
      const modelo = MODELOS_CAMPANHA[campanha];
      const enviado = await enviarModelo(numero, modelo.nome, [nome, data]);
      if (enviado) {
        await registrarNaCentral(admin, p, numero, enviado.waId, modelo.texto(nome, data), enviado.wamid);
        await registrarEnvio(admin, p, campanha, "whatsapp", true, null, true, enviado.wamid);
        ok = true;
      } else {
        await registrarEnvio(admin, p, campanha, "whatsapp", false, "a Meta recusou (modelo não aprovado ou número inválido)", true);
      }
    } else {
      if (!p.email) {
        r.puladas++;
        continue;
      }
      const email = campanha === "oferta" ? emailOferta(p.email, p.nome, OFERTA.desconto, data) : emailAjudaTeste(p.email, p.nome, data);
      const enviado = await enviarEmail(email);
      await registrarEnvio(admin, p, campanha, "email", enviado.enviado, enviado.enviado ? null : (enviado.motivo ?? "falhou"), true);
      ok = enviado.enviado;
      // 429 = limite do serviço de e-mail (por segundo ou do dia): para aqui; quem ficou recebe quando tocar de novo
      if (!ok && enviado.motivo?.includes("429")) {
        r.falhas++;
        revalidatePath("/admin");
        return { ...r, erro: "o serviço de e-mail chegou no limite de envios (tente de novo mais tarde ou amanhã)" };
      }
      await esperar(PAUSA_EMAIL_MS);
    }

    if (!ok) {
      r.falhas++;
      continue;
    }
    r.enviadas++;
    // a oferta passa a valer (ou é renovada) a partir desta mensagem
    if (campanha === "oferta") {
      await admin
        .from("ofertas")
        .upsert({ profissional_id: p.id, desconto: OFERTA.desconto, valida_ate: validaAte.toISOString() }, { onConflict: "profissional_id" });
    }
  }
  revalidatePath("/admin");
  return r;
}
