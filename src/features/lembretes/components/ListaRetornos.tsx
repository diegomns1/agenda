"use client";

import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { CheckIcon, MessageCircleIcon, RepeatIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import { marcarRetornoAvisado } from "@/features/lembretes/actions";
import { LinkWhatsApp } from "@/features/mensagens/components/LinkWhatsApp";
import { montarMensagemDeRetorno, type Mensagens } from "@/features/mensagens/modelos";
import { Button } from "@/components/ui/button";
import type { RetornoPendente } from "@/types/database";

type Props = {
  retornos: RetornoPendente[];
  mensagens: Mensagens;
  /** algum serviço já tem prazo de volta? Se não, mostra onde configurar. */
  configurado: boolean;
};

function diasDesde(iso: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
}

function Item({ r, mensagens }: { r: RetornoPendente; mensagens: Mensagens }) {
  const [pendente, iniciar] = useTransition();

  function marcar(dispensado: boolean) {
    iniciar(async () => {
      const res = await marcarRetornoAvisado(r.agendamento_id, true, dispensado);
      if (!res.ok) {
        toast.error(res.erro ?? "Não foi possível salvar.");
        return;
      }
      toast.success(dispensado ? `${r.cliente_nome} saiu da lista.` : "Marcado como avisado.", {
        action: { label: "Desfazer", onClick: () => void marcarRetornoAvisado(r.agendamento_id, false) },
      });
    });
  }

  const dias = diasDesde(r.atendido_em);

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          <Link href={`/clientes/${r.cliente_id}`} className="hover:underline">
            {r.cliente_nome}
          </Link>
        </p>
        <p className="truncate text-sm text-muted-foreground">
          {r.servico_nome} · última vez há {dias} dia{dias === 1 ? "" : "s"}
        </p>
        {r.aviso_erro ? (
          <p className="flex items-center gap-1 text-mini text-aviso-forte">
            <TriangleAlertIcon className="size-3" /> não saiu sozinho: {r.aviso_erro}
          </p>
        ) : null}
      </div>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        {r.telefone ? (
          <Button asChild size="sm" className="flex-1 sm:flex-none" disabled={pendente}>
            <LinkWhatsApp
              telefone={r.telefone}
              mensagem={montarMensagemDeRetorno(mensagens.modelos.retorno, r, mensagens.contexto)}
              aoAbrir={() => marcar(false)}
            >
              <MessageCircleIcon />
              Chamar para voltar
            </LinkWhatsApp>
          </Button>
        ) : (
          <Button size="sm" variant="outline" className="flex-1 sm:flex-none" onClick={() => marcar(false)} disabled={pendente}>
            <CheckIcon />
            Já avisei
          </Button>
        )}
        <Button
          size="icon"
          variant="ghost"
          onClick={() => marcar(true)}
          disabled={pendente}
          aria-label={`Tirar ${r.cliente_nome} da lista`}
          title="Tirar da lista"
        >
          <XIcon />
        </Button>
      </div>
    </li>
  );
}

/** Lembretes → "Hora da manutenção": quem passou do prazo de volta e não marcou de novo. */
export function ListaRetornos({ retornos, mensagens, configurado }: Props) {
  if (!configurado) {
    return (
      <Link
        href="/servicos"
        className="flex items-start gap-3 rounded-xl border border-dashed p-4 transition-colors hover:bg-muted/50"
      >
        <RepeatIcon className="mt-0.5 size-5 shrink-0 text-primary" />
        <span className="grid gap-0.5">
          <span className="text-sm font-semibold">Hora da manutenção</span>
          <span className="text-sm text-muted-foreground">
            Diga em Serviços de quantos em quantos dias cada um precisa de manutenção. Quem passar do prazo sem marcar aparece
            aqui, com a mensagem pronta para chamar de volta. Configurar →
          </span>
        </span>
      </Link>
    );
  }

  if (!retornos.length) return null;

  return (
    <section className="grid gap-2">
      <div>
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          <RepeatIcon className="size-4 text-primary" />
          Hora da manutenção
        </h2>
        <p className="text-sm text-muted-foreground">Passaram do prazo de volta e ainda não marcaram de novo.</p>
      </div>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card">
        {retornos.map((r) => (
          <Item key={r.agendamento_id} r={r} mensagens={mensagens} />
        ))}
      </ul>
    </section>
  );
}
