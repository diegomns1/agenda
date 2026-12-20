import "server-only";
import { criarClienteServidor } from "@/lib/supabase/server";
import { criarClientePublico } from "@/features/online/publico";
import { temRecurso } from "@/lib/planos";
import type { Profile } from "@/types/database";
import type { ConfigFidelidade } from "./regras";

/** Cartão ligado e o plano permite? null = não mostrar nada de fidelidade no painel. */
export function configDoPerfil(perfil: Pick<Profile, "plano" | "fidelidade_ativa" | "fidelidade_meta" | "fidelidade_premio" | "fidelidade_desde">): ConfigFidelidade | null {
  if (!temRecurso(perfil.plano, "fidelidade") || !perfil.fidelidade_ativa || !perfil.fidelidade_desde) return null;
  return { ativa: true, meta: perfil.fidelidade_meta, premio: perfil.fidelidade_premio };
}

/** Selos de cada cliente da profissional logada (id → selos). Clientes sem selo voltam com 0. */
export async function selosDasClientes(clienteIds: string[]): Promise<Record<string, number>> {
  const ids = [...new Set(clienteIds.filter(Boolean))];
  if (!ids.length) return {};
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("fidelidade_selos", { p_clientes: ids });
  if (error) {
    console.error("[fidelidade] selos", error.message);
    return {};
  }
  return Object.fromEntries((data ?? []).map((l) => [l.cliente_id, l.selos]));
}

export type CartaoPublico = {
  cliente: string;
  negocio: string;
  logo_url: string | null;
  instagram: string | null;
  cor_primaria: string;
  cor_secundaria: string;
  slug: string | null;
  selos: number;
  meta: number;
  premio: string;
};

/** Cartão pelo link público. null = código errado, cartão desligado ou conta sem o recurso. */
export async function obterCartaoPublico(codigo: string): Promise<CartaoPublico | null> {
  if (!/^[a-f0-9]{12}$/.test(codigo)) return null;
  const { data, error } = await criarClientePublico().rpc("cartao_fidelidade", { p_codigo: codigo });
  if (error || !data) return null;
  return data as unknown as CartaoPublico;
}
