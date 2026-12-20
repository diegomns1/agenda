// Vigia do Vaguinha (roda na VPS pelo cron a cada 5 minutos).
// - Abre https://painel.vaguinha.app/login como uma pessoa abriria (passa pelo nginx e pelo HTTPS).
// - Duas falhas seguidas (10 min fora do ar): avisa o Diego por e-mail (Resend) e por notificação no celular
//   (push para as contas de admin que ativaram notificações). Quando volta, avisa que voltou.
// - Uma vez por dia confere se o backup da noite rodou (arquivo de hoje ou de ontem em /root/vaguinha/backups).
// Usa as chaves que já estão em /root/vaguinha/config/env; nenhuma senha nova.
// Teste: node /root/vaguinha/vigia.mjs --teste   (manda um aviso de teste)
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";

const ESTADO = "/root/vaguinha/vigia.json";
const ENDERECO = "https://painel.vaguinha.app/login";
const FALHAS_PARA_AVISAR = 2;
const teste = process.argv.includes("--teste");

const env = Object.fromEntries(
  readFileSync("/root/vaguinha/config/env", "utf8")
    .split("\n")
    .filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/\\\$/g, "$")]),
);

const estado = existsSync(ESTADO) ? JSON.parse(readFileSync(ESTADO, "utf8")) : { falhas: 0, fora_desde: null, avisado: false, backup_conferido: null };
const salvar = () => writeFileSync(ESTADO, JSON.stringify(estado, null, 2), { mode: 0o600 });
const agoraBR = () => new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });

async function painelNoAr() {
  try {
    const r = await fetch(ENDERECO, { redirect: "manual", signal: AbortSignal.timeout(20_000), headers: { "User-Agent": "vaguinha-vigia" } });
    return r.status === 200 ? null : `respondeu ${r.status}`;
  } catch (e) {
    return e?.name === "TimeoutError" ? "não respondeu em 20 segundos" : `erro de conexão (${e?.cause?.code ?? e?.message ?? "desconhecido"})`;
  }
}

async function email(assunto, texto) {
  const para = env.EMAIL_ADMIN || env.NEXT_PUBLIC_EMAIL_CONTATO || "contato@vaguinha.app";
  if (!env.RESEND_API_KEY || !env.EMAIL_REMETENTE) return "e-mail não configurado";
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_REMETENTE, to: [para], subject: assunto, text: texto }),
      signal: AbortSignal.timeout(20_000),
    });
    return r.ok ? null : `e-mail: HTTP ${r.status}`;
  } catch (e) {
    return `e-mail: ${e?.message ?? e}`;
  }
}

async function push(titulo, corpo) {
  const URL_BASE = env.NEXT_PUBLIC_SUPABASE_URL;
  const CHAVE = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!URL_BASE || !CHAVE || !env.VAPID_PRIVATE_KEY || !env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) return "push não configurado";
  const cab = { apikey: CHAVE, Authorization: `Bearer ${CHAVE}` };
  try {
    const r = await fetch(`${URL_BASE}/auth/v1/admin/users?per_page=1000`, { headers: cab, signal: AbortSignal.timeout(20_000) });
    const { users } = await r.json();
    const admins = (users ?? []).filter((u) => u.app_metadata?.role === "admin").map((u) => u.id);
    if (!admins.length) return "nenhum admin";
    const s = await fetch(`${URL_BASE}/rest/v1/push_subscriptions?select=endpoint,p256dh,auth&profissional_id=in.(${admins.join(",")})`, { headers: cab, signal: AbortSignal.timeout(20_000) });
    const inscricoes = await s.json();
    if (!Array.isArray(inscricoes) || !inscricoes.length) return "admin sem notificações ativadas";
    const webpush = createRequire("/root/vaguinha/atual/package.json")("web-push");
    webpush.setVapidDetails(env.VAPID_SUBJECT || "mailto:contato@vaguinha.app", env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
    const dados = JSON.stringify({ title: titulo, body: corpo, url: "/admin" });
    const r2 = await Promise.allSettled(inscricoes.map((i) => webpush.sendNotification({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } }, dados)));
    return r2.some((x) => x.status === "fulfilled") ? null : "push falhou";
  } catch (e) {
    return `push: ${e?.message ?? e}`;
  }
}

async function avisar(assunto, texto) {
  const [e, p] = await Promise.all([email(assunto, texto), push(assunto, texto)]);
  console.log(`${agoraBR()} aviso "${assunto}" · e-mail: ${e ?? "ok"} · celular: ${p ?? "ok"}`);
}

function backupDeHojeOuOntem() {
  const dir = "/root/vaguinha/backups";
  if (!existsSync(dir)) return false;
  const arquivos = readdirSync(dir).filter((f) => f.endsWith(".json.gz")).sort();
  const ultimo = arquivos.at(-1)?.slice(0, 10);
  if (!ultimo) return false;
  return Date.now() - new Date(`${ultimo}T12:00:00Z`).getTime() < 40 * 3_600_000;
}

if (teste) {
  await avisar("Vaguinha: teste do vigia", `Teste do vigia (${agoraBR()}). Se chegou, os avisos de queda estão funcionando.`);
  process.exit(0);
}

const problema = await painelNoAr();
if (problema) {
  estado.falhas += 1;
  estado.fora_desde ??= new Date().toISOString();
  if (estado.falhas >= FALHAS_PARA_AVISAR && !estado.avisado) {
    await avisar(
      "⚠️ Vaguinha fora do ar",
      `O painel (painel.vaguinha.app) ${problema}. Fora desde ${new Date(estado.fora_desde).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}.\n\nAs profissionais não conseguem abrir a agenda nem receber agendamentos pelo link. Chame o Claude para ver o que houve.`,
    );
    estado.avisado = true;
  }
} else {
  if (estado.avisado) {
    const minutos = Math.round((Date.now() - new Date(estado.fora_desde).getTime()) / 60_000);
    await avisar("✅ Vaguinha voltou", `O painel voltou a funcionar (${agoraBR()}). Ficou fora cerca de ${minutos} minutos.`);
  }
  estado.falhas = 0;
  estado.fora_desde = null;
  estado.avisado = false;
}

// backup: confere uma vez por dia, depois das 7h (o backup roda às 3h)
const hojeBR = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
const horaBR = Number(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }));
if (horaBR >= 7 && estado.backup_conferido !== hojeBR) {
  estado.backup_conferido = hojeBR;
  if (!backupDeHojeOuOntem()) {
    await avisar("⚠️ Backup do Vaguinha não rodou", "O backup diário dos dados não foi feito nas últimas horas. Chame o Claude para conferir.");
  }
}

salvar();
