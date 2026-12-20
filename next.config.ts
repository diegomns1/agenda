import type { NextConfig } from "next";

// A integração Supabase ↔ Vercel cria SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY / SUPABASE_ANON_KEY.
// Aqui garantimos que as variáveis NEXT_PUBLIC_* (usadas no código) existam mesmo quando só
// as versões sem prefixo foram definidas. Os valores são embutidos no build.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.SUPABASE_PUBLISHABLE_KEY ??
  process.env.SUPABASE_ANON_KEY;

// Proteções enviadas em toda resposta:
// - ninguém pode mostrar o painel dentro de outro site (golpe de "clique escondido");
// - o navegador não "adivinha" o tipo de arquivo; só fala com o site por HTTPS;
// - câmera e localização desligadas; microfone só no próprio site (gravar áudio na Central).
const CABECALHOS_SEGURANCA = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: CABECALHOS_SEGURANCA }];
  },
  // Renderização dinâmica clássica (sessão via cookies em toda página da área logada).
  // cacheComponents fica desligado de propósito: simplifica auth + RLS.
  env: {
    ...(supabaseUrl ? { NEXT_PUBLIC_SUPABASE_URL: supabaseUrl } : {}),
    ...(supabaseAnonKey ? { NEXT_PUBLIC_SUPABASE_ANON_KEY: supabaseAnonKey } : {}),
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
