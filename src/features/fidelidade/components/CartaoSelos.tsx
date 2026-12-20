import { CheckIcon, GiftIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { situacaoDoCartao } from "../regras";

type Props = {
  selos: number;
  meta: number;
  className?: string;
  /** menor, para listas e para a prévia */
  compacto?: boolean;
};

/**
 * Os selos do cartão: bolinhas preenchidas com a cor da marca e a última com o presente.
 * Usado na página pública do cartão, na ficha da cliente e na prévia da configuração.
 */
export function CartaoSelos({ selos, meta, className, compacto = false }: Props) {
  const s = situacaoDoCartao(selos, meta);
  const colunas = meta <= 6 ? meta : meta <= 10 ? 5 : meta <= 12 ? 6 : meta <= 20 ? 5 : 6;

  return (
    <ol
      aria-label={`${s.preenchidos} de ${meta} selos`}
      className={cn("grid justify-items-center", compacto ? "gap-1.5" : "gap-2.5", className)}
      style={{ gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: meta }, (_, i) => {
        const cheio = i < s.preenchidos;
        const ultimo = i === meta - 1;
        return (
          <li
            key={i}
            aria-hidden
            className={cn(
              "flex aspect-square w-full items-center justify-center rounded-full border-2 transition-colors",
              compacto ? "max-w-9" : "max-w-14",
              cheio
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : ultimo
                  ? "border-dashed border-primary/60 bg-primary/5 text-primary"
                  : "border-dashed border-primary/30 bg-background/60 text-primary/40",
            )}
          >
            {ultimo ? (
              <GiftIcon className={compacto ? "size-4" : "size-6"} />
            ) : cheio ? (
              <CheckIcon className={compacto ? "size-4" : "size-6"} strokeWidth={3} />
            ) : (
              <span className={cn("font-semibold", compacto ? "text-[0.65rem]" : "text-sm")}>{i + 1}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
