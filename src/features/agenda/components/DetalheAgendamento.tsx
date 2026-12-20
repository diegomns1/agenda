"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  BanIcon,
  CheckIcon,
  GiftIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
  UserRoundIcon,
  UserXIcon,
} from "lucide-react";
import { alterarStatusAgendamento, excluirAgendamento } from "@/features/agenda/actions";
import { BotaoLembrarCliente } from "@/features/lembretes/components/BotaoLembrarCliente";
import { MenuMensagens } from "@/features/mensagens/components/MenuMensagens";
import type { Mensagens } from "@/features/mensagens/modelos";
import { STATUS_AGENDAMENTO } from "@/features/agenda/schema";
import { VISUAL_STATUS } from "@/features/agenda/visual";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatarData, horaDe } from "@/lib/datas";
import { formatarMoeda } from "@/lib/moeda";
import { cn } from "@/lib/utils";
import type { EstadoForm } from "@/components/formulario/tipos";
import type { Agendamento, StatusAgendamento } from "@/types/database";
import type { ClienteResumo } from "./FormAgendamento";
import { desfazerPremio, usarPremio } from "@/features/fidelidade/actions";
import { mensagemDoCartao, situacaoDoCartao, textoDoPremio, type FidelidadeAgenda } from "@/features/fidelidade/regras";

type Props = {
  agendamento: Agendamento | null;
  clientes: ClienteResumo[];
  mensagens: Mensagens;
  fidelidade?: FidelidadeAgenda | null;
  aoFechar: () => void;
  aoEditar: (a: Agendamento) => void;
};

export function DetalheAgendamento({ agendamento: a, clientes, mensagens, fidelidade = null, aoFechar, aoEditar }: Props) {
  const [confirmando, setConfirmando] = useState<"cancelar" | "excluir" | null>(null);
  const [pendente, iniciar] = useTransition();

  function executar(fn: () => Promise<EstadoForm>, desfazer?: () => Promise<EstadoForm>) {
    iniciar(async () => {
      const r = await fn();
      if (r.ok) {
        if (r.mensagem) {
          // "Concluído"/"Faltou" são um toque só: a notificação traz "Desfazer" por alguns segundos
          toast.success(r.mensagem, desfazer ? { duration: 7000, action: { label: "Desfazer", onClick: () => void desfazer().then((d) => d.ok && toast.success("Desfeito.")) } } : undefined);
        }
        aoFechar();
      } else if (r.erro) toast.error(r.erro);
    });
  }

  function mudarStatus(id: string, novo: StatusAgendamento, anterior: StatusAgendamento) {
    executar(
      () => alterarStatusAgendamento(id, novo),
      () => alterarStatusAgendamento(id, anterior),
    );
  }

  const cliente = a?.cliente_id ? clientes.find((c) => c.id === a.cliente_id) : undefined;
  const status = a ? STATUS_AGENDAMENTO[a.status] : null;
  const IconeStatus = a && a.tipo === "atendimento" ? VISUAL_STATUS[a.status].Icone : null;
  const botao = "h-toque sm:h-8";

  // cartão fidelidade da cliente deste atendimento
  const cartao = a?.tipo === "atendimento" && a.cliente_id && fidelidade ? fidelidade.clientes[a.cliente_id] : undefined;
  const situacao = cartao && fidelidade ? situacaoDoCartao(cartao.selos, fidelidade.meta) : null;
  const premioPronto = Boolean(situacao?.completo) && a !== null && (a.status === "agendado" || a.status === "concluido" || a.status === "pendente");
  const textoCartao =
    cartao && fidelidade && a
      ? mensagemDoCartao({ nome: a.cliente_nome ?? "", selos: cartao.selos, meta: fidelidade.meta, premio: fidelidade.premio, link: cartao.link, negocio: fidelidade.negocio })
      : undefined;

  return (
    <>
      <Dialog open={a !== null && confirmando === null} onOpenChange={(aberto) => !aberto && aoFechar()}>
        <DialogContent>
          {a ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2 pr-10 text-lg">
                  {a.tipo === "bloqueio" ? a.titulo : a.cliente_nome}
                  {a.tipo === "atendimento" && status ? (
                    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium", status.cor)}>
                      {IconeStatus ? <IconeStatus aria-hidden className="size-3" /> : null}
                      {status.rotulo}
                    </span>
                  ) : null}
                </DialogTitle>
                <DialogDescription>
                  {formatarData(a.inicio, "EEEE, dd/MM")} · {horaDe(a.inicio)} às {horaDe(a.fim)}
                  {a.origem === "online" ? " · pedido pelo link" : ""}
                </DialogDescription>
              </DialogHeader>

              {a.tipo === "atendimento" && (a.cliente_confirmou_em || a.resposta_cliente) ? (
                <p
                  className={cn(
                    "rounded-lg px-3 py-2 text-sm",
                    a.cliente_confirmou_em ? "bg-sucesso text-sucesso-texto" : "bg-muted/60",
                  )}
                >
                  {a.cliente_confirmou_em
                    ? `✅ Confirmou pelo WhatsApp (${formatarData(a.cliente_confirmou_em, "dd/MM 'às' HH:mm")})`
                    : "💬 Respondeu o lembrete:"}
                  {a.resposta_cliente && !a.cliente_confirmou_em ? <span className="mt-0.5 block whitespace-pre-wrap">“{a.resposta_cliente}”</span> : null}
                </p>
              ) : null}

              {a.tipo === "atendimento" ? (
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Serviço</dt>
                    <dd>
                      {a.servico_id ? (
                        a.servico_nome
                      ) : (
                        <button
                          type="button"
                          onClick={() => aoEditar(a)}
                          className="-my-2 inline-flex min-h-toque items-center font-medium text-primary underline underline-offset-4"
                        >
                          + Adicionar serviço
                        </button>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Valor</dt>
                    <dd>{a.valor ? formatarMoeda(a.valor) : "—"}</dd>
                  </div>
                  {a.observacoes ? (
                    <div className="col-span-2">
                      <dt className="text-xs text-muted-foreground">Observações</dt>
                      <dd className="whitespace-pre-wrap">{a.observacoes}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : a.observacoes ? (
                <p className="text-sm whitespace-pre-wrap">{a.observacoes}</p>
              ) : null}

              {premioPronto && a.cliente_id && fidelidade ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm">
                  <GiftIcon className="size-4 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <strong>Cartão fidelidade completo!</strong> Ela ganha: {textoDoPremio(fidelidade.premio)}
                  </span>
                  <Button
                    size="sm"
                    className="h-toque sm:h-8"
                    disabled={pendente}
                    onClick={() => {
                      const clienteId = a.cliente_id!;
                      executar(
                        () => usarPremio(clienteId, a.id),
                        () => desfazerPremio(clienteId),
                      );
                    }}
                  >
                    Usar neste atendimento
                  </Button>
                </div>
              ) : cartao && fidelidade && situacao ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <GiftIcon className="size-4 shrink-0 text-primary" />
                  Cartão fidelidade: {situacao.preenchidos} de {fidelidade.meta} selos
                </p>
              ) : null}

              {/* 1) contato e edição (contornados) */}
              <div className="grid grid-cols-2 gap-2 pt-1 sm:flex sm:flex-wrap">
                {a.tipo === "atendimento" ? (
                  <>
                    {cliente?.telefone ? (
                      <MenuMensagens agendamento={a} telefone={cliente.telefone} mensagens={mensagens} cartao={textoCartao} className={cn(botao, "col-span-2")} />
                    ) : a.status === "agendado" ? (
                      // sem WhatsApp cadastrado: só dá para marcar o lembrete como feito
                      <BotaoLembrarCliente
                        agendamento={a}
                        telefone={null}
                        mensagens={mensagens}
                        tamanho="sm"
                        destaque={false}
                        className={cn(botao, "col-span-2")}
                      />
                    ) : null}
                    {a.cliente_id ? (
                      <Button asChild variant="outline" className={botao}>
                        <Link href={`/clientes/${a.cliente_id}`}>
                          <UserRoundIcon />
                          Ficha
                        </Link>
                      </Button>
                    ) : null}
                    {a.status !== "cancelado" ? (
                      <Button variant="outline" className={botao} onClick={() => aoEditar(a)}>
                        <PencilIcon />
                        Editar
                      </Button>
                    ) : null}
                  </>
                ) : (
                  <Button variant="outline" className={botao} onClick={() => aoEditar(a)}>
                    <PencilIcon />
                    Editar
                  </Button>
                )}
              </div>

              {/* 2) como foi: uma ação principal só; "Cancelar" fica separado, à direita */}
              <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                {a.tipo === "atendimento" ? (
                  <>
                    {a.status === "pendente" ? (
                      <>
                        <Button className={cn(botao, "flex-1 sm:flex-none")} disabled={pendente} onClick={() => executar(() => alterarStatusAgendamento(a.id, "agendado"))}>
                          <CheckIcon />
                          Confirmar pedido
                        </Button>
                        <Button variant="ghost" className={cn(botao, "ml-auto text-destructive")} disabled={pendente} onClick={() => setConfirmando("cancelar")}>
                          <BanIcon />
                          Recusar
                        </Button>
                      </>
                    ) : null}
                    {a.status === "agendado" ? (
                      <>
                        <Button className={cn(botao, "flex-1 sm:flex-none")} disabled={pendente} onClick={() => mudarStatus(a.id, "concluido", a.status)}>
                          <CheckIcon />
                          Concluído
                        </Button>
                        <Button variant="secondary" className={cn(botao, "flex-1 sm:flex-none")} disabled={pendente} onClick={() => mudarStatus(a.id, "faltou", a.status)}>
                          <UserXIcon />
                          Faltou
                        </Button>
                        <Button variant="ghost" className={cn(botao, "w-full text-destructive sm:ml-auto sm:w-auto")} disabled={pendente} onClick={() => setConfirmando("cancelar")}>
                          <BanIcon />
                          Cancelar atendimento
                        </Button>
                      </>
                    ) : a.status !== "pendente" ? (
                      <Button variant="outline" className={botao} disabled={pendente} onClick={() => mudarStatus(a.id, "agendado", a.status)}>
                        <RotateCcwIcon />
                        Voltar para agendado
                      </Button>
                    ) : null}
                  </>
                ) : (
                  <Button variant="ghost" className={cn(botao, "text-destructive")} disabled={pendente} onClick={() => setConfirmando("excluir")}>
                    <Trash2Icon />
                    Remover compromisso
                  </Button>
                )}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmando !== null} onOpenChange={(aberto) => !aberto && setConfirmando(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmando === "cancelar" ? (a?.status === "pendente" ? "Recusar este pedido?" : "Cancelar este atendimento?") : "Remover este compromisso?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmando === "cancelar"
                ? a?.status === "pendente"
                  ? "O horário volta a ficar livre. Se puder, avise pelo WhatsApp."
                  : "O horário volta a ficar livre. O registro continua no histórico como cancelado."
                : "O período volta a ficar disponível para marcar atendimentos."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (!a) return;
                const acao = confirmando === "cancelar" ? () => alterarStatusAgendamento(a.id, "cancelado") : () => excluirAgendamento(a.id);
                setConfirmando(null);
                executar(acao);
              }}
            >
              {confirmando === "cancelar" ? (a?.status === "pendente" ? "Recusar" : "Cancelar atendimento") : "Remover"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
