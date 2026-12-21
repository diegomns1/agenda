// Backup diário dos dados do Vaguinha (roda na VPS pelo cron às 3h).
// Usa a chave de serviço que já está em /root/vaguinha/config/env (nada de senha nova) e a API do Supabase:
// copia TODAS as tabelas (descobre sozinho as que forem criadas depois) e a lista de contas (sem senhas)
// para /root/vaguinha/backups/AAAA-MM-DD.json.gz.
// Guarda os últimos 14 dias. A estrutura das tabelas está no repositório (supabase/migrations).
import { readFileSync, writeFileSync, readdirSync, unlinkSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";

const DIR = "/root/vaguinha/backups";
const MANTER = 14;
// Sempre copia estas (a lista automática do Supabase às vezes deixa alguma de fora, como aconteceu com sugestoes)
// e soma qualquer tabela nova que ela encontrar.
const TABELAS_MINIMAS = [
  "profiles", "servicos", "clientes", "agendamentos", "agendamento_eventos", "push_subscriptions", "cobrancas",
  "assistente_uso", "ativacao_envios", "fidelidade_movimentos", "imagens_ia", "ofertas", "sugestoes",
  "whatsapp_codigos", "whatsapp_conexoes", "whatsapp_contatos", "whatsapp_conversa", "whatsapp_mensagens",
  "whatsapp_propostas", "whatsapp_recebidas", "whatsapp_vinculos",
];

const env = Object.fromEntries(
  readFileSync("/root/vaguinha/config/env", "utf8")
    .split("\n")
    .filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/\\\$/g, "$")]),
);
const URL_BASE = env.NEXT_PUBLIC_SUPABASE_URL;
const CHAVE = env.SUPABASE_SERVICE_ROLE_KEY;
const cab = { apikey: CHAVE, Authorization: `Bearer ${CHAVE}` };

// Pergunta ao Supabase quais tabelas existem (a descrição da API lista todas as tabelas do esquema public).
async function listarTabelas() {
  const r = await fetch(`${URL_BASE}/rest/v1/`, { headers: { ...cab, Accept: "application/openapi+json" } });
  if (!r.ok) throw new Error(`lista de tabelas: HTTP ${r.status}`);
  const nomes = Object.keys((await r.json()).definitions ?? {});
  if (!nomes.length) throw new Error("lista de tabelas vazia");
  return [...new Set([...TABELAS_MINIMAS, ...nomes])].sort();
}

async function tabela(nome) {
  const linhas = [];
  for (let de = 0; ; de += 1000) {
    const r = await fetch(`${URL_BASE}/rest/v1/${nome}?select=*`, { headers: { ...cab, Range: `${de}-${de + 999}`, "Range-Unit": "items" } });
    // tabela da lista fixa que ainda não existe no banco: não é erro do backup, só fica anotada
    if (r.status === 404) return null;
    if (!r.ok && r.status !== 206) throw new Error(`${nome}: HTTP ${r.status}`);
    const parte = await r.json();
    linhas.push(...parte);
    if (parte.length < 1000) break;
  }
  return linhas;
}

async function contas() {
  const lista = [];
  for (let pagina = 1; ; pagina++) {
    const r = await fetch(`${URL_BASE}/auth/v1/admin/users?page=${pagina}&per_page=1000`, { headers: cab });
    if (!r.ok) throw new Error(`contas: HTTP ${r.status}`);
    const { users } = await r.json();
    lista.push(...users.map((u) => ({ id: u.id, email: u.email, created_at: u.created_at, app_metadata: u.app_metadata, user_metadata: u.user_metadata })));
    if (users.length < 1000) break;
  }
  return lista;
}

const inicio = Date.now();
const dados = { gerado_em: new Date().toISOString(), tabelas: {}, contas: [] };
const erros = [];
const ausentes = [];
let TABELAS = TABELAS_MINIMAS;
try {
  TABELAS = await listarTabelas();
} catch (e) {
  erros.push(String(e.message));
}
for (const t of TABELAS) {
  try {
    const linhas = await tabela(t);
    if (linhas) dados.tabelas[t] = linhas;
    else ausentes.push(t);
  } catch (e) {
    erros.push(String(e.message));
  }
}
try {
  dados.contas = await contas();
} catch (e) {
  erros.push(String(e.message));
}

mkdirSync(DIR, { recursive: true });
const dia = new Date().toISOString().slice(0, 10);
const arquivo = `${DIR}/${dia}.json.gz`;
writeFileSync(arquivo, gzipSync(JSON.stringify(dados)), { mode: 0o600 });

// apaga os mais antigos
const antigos = readdirSync(DIR).filter((f) => f.endsWith(".json.gz")).sort().reverse().slice(MANTER);
for (const f of antigos) unlinkSync(`${DIR}/${f}`);

const resumo = Object.entries(dados.tabelas).map(([t, l]) => `${t}=${l.length}`).join(" ");
console.log(`${new Date().toISOString()} backup ${arquivo} contas=${dados.contas.length} ${resumo} (${Date.now() - inicio} ms)${ausentes.length ? ` (não existem no banco: ${ausentes.join(", ")})` : ""}${erros.length ? ` ERROS: ${erros.join("; ")}` : ""}`);
if (erros.length) process.exitCode = 1;
