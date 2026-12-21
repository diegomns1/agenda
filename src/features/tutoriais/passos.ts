/* Estado do "Comece a receber clientes" (passos feitos/pulados e lista escondida), guardado no cookie do aparelho. */

export const COOKIE_PASSOS = "vg_passos";

export type Passo = {
  id: string;
  feito: boolean;
  titulo: string;
  texto: string;
  href: string;
  botao: string;
  /** atalho opcional ao lado (ex.: importar do Google) */
  extra?: { href: string; rotulo: string };
  /** passo resolvido ali mesmo, sem trocar de tela: copiar o link ou ligar os avisos */
  acao?: { tipo: "link"; url: string } | { tipo: "avisos" };
};

/** feitos: passos que só o aparelho sabe que foram feitos (ex.: copiou o link) */
export type EstadoPassos = { pulados: string[]; feitos: string[]; oculto: boolean };

/** Lê o cookie (no servidor, para a lista nem aparecer se estiver escondida). */
export function lerEstadoPassos(valor: string | undefined): EstadoPassos {
  try {
    const e = JSON.parse(decodeURIComponent(valor ?? "")) as Partial<EstadoPassos>;
    const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
    return { pulados: lista(e.pulados), feitos: lista(e.feitos), oculto: e.oculto === true };
  } catch {
    return { pulados: [], feitos: [], oculto: false };
  }
}
