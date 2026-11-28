"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { pedirExclusaoDaConta } from "../exclusao";

/** Botão de pedir a exclusão da conta, com uma confirmação antes (ver features/perfil/exclusao.ts). */
export function PedirExclusao() {
  const [confirmando, setConfirmando] = useState(false);
  const [resultado, setResultado] = useState<{ ok: boolean; mensagem: string } | null>(null);
  const [enviando, iniciar] = useTransition();

  if (resultado?.ok) {
    return (
      <p role="status" className="rounded-xl border bg-muted/40 px-3 py-2.5 text-sm">
        {resultado.mensagem}
      </p>
    );
  }

  return (
    <div className="grid gap-3">
      {resultado ? (
        <p role="alert" className="text-sm text-destructive">
          {resultado.mensagem}
        </p>
      ) : null}
      {confirmando ? (
        <>
          <p className="text-sm font-semibold">Tem certeza? Depois de apagada, a conta não volta.</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="destructive"
              className="h-toque sm:h-9"
              disabled={enviando}
              onClick={() => iniciar(async () => setResultado(await pedirExclusaoDaConta()))}
            >
              {enviando ? "Enviando..." : "Sim, pedir para apagar"}
            </Button>
            <Button variant="outline" className="h-toque sm:h-9" disabled={enviando} onClick={() => setConfirmando(false)}>
              Cancelar
            </Button>
          </div>
        </>
      ) : (
        <Button variant="outline" className="h-toque w-fit text-destructive hover:text-destructive sm:h-9" onClick={() => setConfirmando(true)}>
          Pedir para apagar minha conta
        </Button>
      )}
    </div>
  );
}
