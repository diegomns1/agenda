"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { Celular } from "../conteudo";

/**
 * Vídeo de tutorial com uma versão para cada celular (28/11/2026). Abre no do celular de quem está vendo
 * (o servidor descobre pelo navegador) e dá para trocar no botão Android / iPhone.
 */
export function VideoPorCelular({ android, iphone, inicial, titulo }: { android: string; iphone: string; inicial: Celular; titulo: string }) {
  const [celular, setCelular] = useState<Celular>(inicial);
  const opcoes = [
    { id: "android", rotulo: "Android" },
    { id: "iphone", rotulo: "iPhone" },
  ] as const;

  return (
    <div className="grid gap-2">
      <div role="group" aria-label="Vídeo para qual celular" className="inline-flex w-fit rounded-full border bg-muted/50 p-0.5">
        {opcoes.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={celular === o.id}
            onClick={() => setCelular(o.id)}
            className={cn(
              "min-h-9 rounded-full px-4 text-sm font-semibold transition-colors",
              celular === o.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.rotulo}
          </button>
        ))}
      </div>
      <video
        key={celular}
        src={celular === "iphone" ? iphone : android}
        title={`Vídeo: ${titulo} (${celular === "iphone" ? "iPhone" : "Android"})`}
        controls
        playsInline
        preload="metadata"
        className="max-h-[70svh] w-full rounded-xl bg-black"
      />
    </div>
  );
}
