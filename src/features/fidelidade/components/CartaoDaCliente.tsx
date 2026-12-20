"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { CopyIcon, GiftIcon, MinusIcon, PlusIcon } from "lucide-react";
import { abrirWhatsApp } from "@/features/mensagens/abrirWhatsApp";
import { IconeWhatsApp } from "@/components/marca/IconeWhatsApp";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { EstadoForm } from "@/components/formulario/tipos";
import { ajustarSelos, desfazerPremio, usarPremio } from "../actions";
import { mensagemDoCartao, situacaoDoCartao, textoDoPremio } from "../regras";
import { CartaoSelos } from "./CartaoSelos";

type Props = {
  clienteId: string;
  nome: string;
  telefone: string | null;
  selos: number;
  meta: number;
  premio: string;
  negocio: string;
  /** link do cartão sem "https://" (vai na mensagem) */
  link: string;
};

/** Cartão fidelidade na ficha da cliente: selos, mandar pelo WhatsApp, usar o prêmio e ajustar à mão. */
export function CartaoDaCliente({ clienteId, nome, telefone, selos, meta, premio, negocio, link }: Props) {
  const [pendente, iniciar] = useTransition();
  const s = situacaoDoCartao(selos, meta);

  function executar(fn: () => Promise<EstadoForm>, desfazer?: () => Promise<EstadoForm>) {
    iniciar(async () => {
      const r = await fn();
      if (r.ok && r.mensagem) {
        toast.success(
          r.mensagem,
          desfazer ? { duration: 7000, action: { label: "Desfazer", onClick: () => void desfazer().then((d) => (d.ok ? toast.success("Desfeito.") : toast.error(d.erro))) } } : undefined,
        );
      } else if (r.erro) toast.error(r.erro);
    });
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(`https://${link}`);
      toast.success("Link do cartão copiado.");
    } catch {
      toast.error("Não foi possível copiar. Segure o dedo no link para copiar.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <GiftIcon className="size-4 text-primary" />
          Cartão fidelidade
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <CartaoSelos selos={selos} meta={meta} compacto className="max-w-sm" />

        {s.completo ? (
          <p className="rounded-lg bg-primary/10 px-3 py-2 text-sm">
            🎁 <strong>Cartão completo!</strong> Ela ganha: <strong>{textoDoPremio(premio)}</strong>
            {s.sobra ? ` (e já tem ${s.sobra} selo${s.sobra === 1 ? "" : "s"} para o próximo cartão)` : ""}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {s.preenchidos} de {meta} selos · {s.faltam === 1 ? "falta 1" : `faltam ${s.faltam}`} para ganhar{" "}
            <strong className="text-foreground">{textoDoPremio(premio)}</strong>
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {s.completo ? (
            <Button className="h-toque sm:h-9" disabled={pendente} onClick={() => executar(() => usarPremio(clienteId), () => desfazerPremio(clienteId))}>
              <GiftIcon />
              Ela usou o prêmio
            </Button>
          ) : null}
          {telefone ? (
            <Button
              variant="outline"
              className="h-toque sm:h-9"
              onClick={() => abrirWhatsApp({ telefone, mensagem: mensagemDoCartao({ nome, selos, meta, premio, link, negocio }) })}
            >
              <IconeWhatsApp className="size-4 text-whatsapp" />
              Mandar o cartão
            </Button>
          ) : null}
          <Button variant="outline" className="h-toque sm:h-9" onClick={copiar}>
            <CopyIcon />
            Copiar link
          </Button>
        </div>

        <div className="flex items-center gap-2 border-t pt-3 text-sm text-muted-foreground">
          <span className="mr-auto">Ajustar selos à mão</span>
          <Button
            variant="outline"
            size="icon"
            className="size-toque sm:size-9"
            aria-label="Tirar 1 selo"
            disabled={pendente || selos <= 0}
            onClick={() => executar(() => ajustarSelos(clienteId, -1))}
          >
            <MinusIcon />
          </Button>
          <Button variant="outline" size="icon" className="size-toque sm:size-9" aria-label="Dar 1 selo" disabled={pendente} onClick={() => executar(() => ajustarSelos(clienteId, 1))}>
            <PlusIcon />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
