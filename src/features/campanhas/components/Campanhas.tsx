"use client";

import { useState } from "react";
import { Loader2Icon, MailIcon, MessageCircleIcon, PercentIcon, LifeBuoyIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { mandarCampanha, situacaoDosModelos } from "../actions";
import { MODELOS_CAMPANHA, OFERTA, type Campanha, type CanalCampanha } from "../regras";

export type ContaCampanha = {
  id: string;
  /** de onde ela veio (ex.: "teste acabou", "pagamento em aberto") */
  grupo: string;
  temEmail: boolean;
  temWhats: boolean;
  jaEmail: boolean;
  jaWhats: boolean;
};

const POR_VEZ = 20;
/** preço aproximado de uma mensagem de marketing da Meta no Brasil, só para a estimativa do aviso */
const CUSTO_MSG = 0.35;

const INFO: Record<Campanha, { titulo: string; explica: string; Icone: typeof PercentIcon; assuntoEmail: string }> = {
  oferta: {
    titulo: `${OFERTA.desconto}% no 1º mês`,
    explica: `Teste acabou sem assinar e pagamento em aberto. Vale ${OFERTA.dias} dias a partir da mensagem; o desconto aparece sozinho em Perfil → Assinatura e, depois da 1ª mensalidade paga, volta ao preço cheio.`,
    Icone: PercentIcon,
    assuntoEmail: `E-mail "${OFERTA.desconto}% de desconto no seu primeiro mês", com o botão Usar meu desconto.`,
  },
  ajuda_teste: {
    titulo: "Ajuda: parou com o teste valendo",
    explica: "Quem começou a montar a agenda, parou, e o teste ainda não acabou. Oferece o vídeo de passo a passo.",
    Icone: LifeBuoyIcon,
    assuntoEmail: 'E-mail "Ainda dá tempo de deixar sua agenda pronta", com o botão Ver os tutoriais.',
  },
};

const ROTULO_STATUS: Record<string, string> = {
  APPROVED: "aprovado ✅",
  PENDING: "em análise na Meta ⏳",
  IN_APPEAL: "em análise na Meta ⏳",
  REJECTED: "recusado pela Meta ❌",
  PAUSED: "pausado pela Meta",
  DISABLED: "desativado pela Meta",
  NAO_EXISTE: "ainda não cadastrado no WhatsApp Manager",
};

/** Campanhas (06/12/2026): oferta de desconto e ajuda, por e-mail e por WhatsApp, com confirmação e andamento. */
export function Campanhas({ contas }: { contas: Record<Campanha, ContaCampanha[]> }) {
  const [pedido, setPedido] = useState<{ campanha: Campanha; canal: CanalCampanha } | null>(null);
  const [statusModelo, setStatusModelo] = useState<Record<Campanha, string | null> | null>(null);
  const [andamento, setAndamento] = useState<{ feitas: number; total: number } | null>(null);

  const faltam = (campanha: Campanha, canal: CanalCampanha) =>
    contas[campanha].filter((c) => (canal === "email" ? c.temEmail && !c.jaEmail : c.temWhats && !c.jaWhats));

  function abrir(campanha: Campanha, canal: CanalCampanha) {
    setPedido({ campanha, canal });
    if (canal === "whatsapp" && !statusModelo) situacaoDosModelos().then(setStatusModelo).catch(() => null);
  }

  async function enviar() {
    if (!pedido) return;
    const lista = faltam(pedido.campanha, pedido.canal).map((c) => c.id);
    const total = { enviadas: 0, puladas: 0, falhas: 0 };
    setAndamento({ feitas: 0, total: lista.length });
    for (let i = 0; i < lista.length; i += POR_VEZ) {
      const r = await mandarCampanha(pedido.campanha, pedido.canal, lista.slice(i, i + POR_VEZ)).catch(() => ({
        enviadas: 0,
        puladas: 0,
        falhas: 0,
        erro: "sem conexão com o painel",
      }));
      total.enviadas += r.enviadas;
      total.puladas += r.puladas;
      total.falhas += r.falhas;
      if (r.erro) {
        toast.error(`Parou no meio: ${r.erro}. ${total.enviadas} enviada${total.enviadas === 1 ? "" : "s"} até aqui; dá para continuar depois.`);
        setAndamento(null);
        setPedido(null);
        return;
      }
      setAndamento({ feitas: Math.min(i + POR_VEZ, lista.length), total: lista.length });
    }
    setAndamento(null);
    setPedido(null);
    const resumo = `${total.enviadas} enviada${total.enviadas === 1 ? "" : "s"}${total.falhas ? `, ${total.falhas} não foi${total.falhas === 1 ? "" : "ram"}` : ""}${total.puladas ? `, ${total.puladas} pulada${total.puladas === 1 ? "" : "s"}` : ""}.`;
    if (total.enviadas) toast.success(resumo);
    else toast.error(`Nada foi enviado. ${resumo}${pedido.canal === "whatsapp" ? " O modelo está aprovado no WhatsApp Manager?" : ""}`);
  }

  const atual = pedido ? faltam(pedido.campanha, pedido.canal) : [];
  const status = pedido && statusModelo ? statusModelo[pedido.campanha] : null;

  return (
    <section className="grid gap-3 rounded-xl border bg-card p-3" aria-label="Campanhas">
      <p className="text-sm font-medium">Campanhas</p>
      {(Object.keys(INFO) as Campanha[]).map((campanha) => {
        const { titulo, explica, Icone } = INFO[campanha];
        const lista = contas[campanha];
        const grupos = Object.entries(
          lista.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.grupo]: (acc[c.grupo] ?? 0) + 1 }), {}),
        );
        return (
          <div key={campanha} className="grid gap-2 rounded-lg border p-3">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Icone className="size-4 text-primary" aria-hidden />
              {titulo} · {lista.length} conta{lista.length === 1 ? "" : "s"}
            </p>
            {grupos.length > 1 ? <p className="text-xs text-muted-foreground">{grupos.map(([g, n]) => `${n} ${g}`).join(" · ")}</p> : null}
            <p className="text-xs text-muted-foreground">{explica}</p>
            <div className="flex flex-wrap gap-2">
              {(["email", "whatsapp"] as const).map((canal) => {
                const n = faltam(campanha, canal).length;
                return (
                  <Button key={canal} variant="outline" size="sm" className="h-9" disabled={!n} onClick={() => abrir(campanha, canal)}>
                    {canal === "email" ? <MailIcon /> : <MessageCircleIcon />}
                    {canal === "email" ? "E-mail" : "WhatsApp"} · {n ? `${n} para mandar` : "todas já receberam"}
                  </Button>
                );
              })}
            </div>
          </div>
        );
      })}

      <Dialog open={pedido !== null} onOpenChange={(v) => !andamento && !v && setPedido(null)}>
        <DialogContent className="sm:max-w-lg">
          {pedido ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {INFO[pedido.campanha].titulo}: {pedido.canal === "email" ? "e-mail" : "WhatsApp"} para {atual.length} conta{atual.length === 1 ? "" : "s"}
                </DialogTitle>
                <DialogDescription>
                  {pedido.canal === "email"
                    ? INFO[pedido.campanha].assuntoEmail
                    : `Modelo "${MODELOS_CAMPANHA[pedido.campanha].nome}": ${statusModelo ? (ROTULO_STATUS[status ?? ""] ?? status ?? "não deu para conferir") : "conferindo na Meta..."}. Custo estimado: uns R$ ${(atual.length * CUSTO_MSG).toFixed(2).replace(".", ",")} na Meta.`}
                </DialogDescription>
              </DialogHeader>
              {pedido.canal === "whatsapp" ? (
                <p className="rounded-lg bg-muted/60 p-3 text-sm leading-relaxed">{MODELOS_CAMPANHA[pedido.campanha].texto("Maria", "dd/mm")}</p>
              ) : null}
              <p className="text-xs text-muted-foreground">Cada conta recebe uma vez por canal. As respostas caem na Central, e a Serena atende.</p>
              <DialogFooter>
                <Button variant="outline" onClick={() => setPedido(null)} disabled={andamento !== null}>
                  Cancelar
                </Button>
                <Button onClick={enviar} disabled={andamento !== null || (pedido.canal === "whatsapp" && status !== "APPROVED")}>
                  {andamento ? <Loader2Icon className="animate-spin" /> : null}
                  {andamento ? `Enviando ${andamento.feitas} de ${andamento.total}...` : `Mandar para ${atual.length}`}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}
