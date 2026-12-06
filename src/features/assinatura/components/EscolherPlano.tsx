"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
import { CheckIcon, CreditCardIcon, ExternalLinkIcon, QrCodeIcon } from "lucide-react";
import { assinar } from "@/features/assinatura/actions";
import { formatarCpfCnpj, PLANOS_ASSINAVEIS, type PlanoAssinavel } from "@/features/assinatura/regras";
import { ESTADO_INICIAL, type EstadoForm } from "@/components/formulario/tipos";
import { Aviso } from "@/components/formulario/Aviso";
import { BotaoEnviar } from "@/components/formulario/BotaoEnviar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatarPreco, PLANOS, type Plano } from "@/lib/planos";
import { cn } from "@/lib/utils";
import { precoComDesconto, type OfertaAtiva } from "@/features/campanhas/regras";

// o que cada plano inclui vem de lib/planos.ts (o mesmo texto do site)

/** Mesmos valores de FORMAS_PAGAMENTO em lib/asaas.ts (que é só do servidor). Sem boleto, por decisão do Diego. */
type Forma = "PIX" | "CREDIT_CARD";
const FORMAS: { id: Forma; nome: string; detalhe: string; Icone: typeof QrCodeIcon }[] = [
  { id: "PIX", nome: "Pix", detalhe: "Todo mês chega a cobrança com o Pix copia-e-cola.", Icone: QrCodeIcon },
  { id: "CREDIT_CARD", nome: "Cartão de crédito", detalhe: "Cadastra uma vez e renova sozinho todo mês.", Icone: CreditCardIcon },
];

type Props = {
  planoAtual: Plano;
  planoAssinado: PlanoAssinavel | null;
  cpfCnpj: string | null;
  temAssinatura: boolean;
  formaAtual: Forma | null;
  /** campanha de desconto na 1ª mensalidade (null = sem oferta) */
  oferta?: OfertaAtiva | null;
};

type Resultado = EstadoForm & { linkPagamento?: string };

export function EscolherPlano({ planoAtual, planoAssinado, cpfCnpj, temAssinatura, formaAtual, oferta = null }: Props) {
  const [plano, setPlano] = useState<PlanoAssinavel>(planoAssinado ?? (planoAtual === "teste" ? "premium" : (planoAtual as PlanoAssinavel)));
  const [forma, setForma] = useState<Forma>(formaAtual ?? "PIX");
  const [documento, setDocumento] = useState(formatarCpfCnpj(cpfCnpj));

  const [estado, acao] = useActionState(async (prev: Resultado, fd: FormData): Promise<Resultado> => {
    const r = (await assinar(prev, fd)) as Resultado;
    if (r.ok) {
      toast.success(r.mensagem);
      if (r.linkPagamento && fd.get("forma") === "PIX") {
        // Pix: o código aparece no topo desta tela (a página recarrega sozinha depois da ação)
        setTimeout(() => document.getElementById("pagar-pix")?.scrollIntoView({ behavior: "smooth", block: "center" }), 400);
      } else if (r.linkPagamento) {
        // No celular o navegador costuma bloquear a aba nova aberta depois da espera do servidor: aí o pagamento
        // abre nesta mesma tela (sem "noopener" de propósito: com ele, window.open devolve sempre null).
        const aba = window.open(r.linkPagamento, "_blank");
        if (aba) aba.opener = null;
        else window.location.assign(r.linkPagamento);
      }
    } else if (r.erro) {
      toast.error(r.erro);
    }
    return r;
  }, ESTADO_INICIAL as Resultado);

  // nada mudou: mesmo plano e mesma forma da assinatura ativa
  // (assinatura antiga "a escolher" tem formaAtual null: pode trocar para Pix ou cartão)
  // com oferta ainda não lançada neste plano, o mesmo plano pode ser enviado de novo: a cobrança em aberto passa a ter o desconto
  const faltaDesconto = Boolean(oferta) && oferta?.planoAplicado !== plano;
  const mesmoPlano = temAssinatura && planoAssinado === plano && formaAtual === forma && !faltaDesconto;
  const soAplicaDesconto = temAssinatura && planoAssinado === plano && formaAtual === forma && faltaDesconto;
  const soTrocaForma = temAssinatura && planoAssinado === plano && formaAtual !== forma;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{temAssinatura ? "Trocar de plano" : "Assinar um plano"}</CardTitle>
        <CardDescription>
          Mensalidade por Pix ou cartão de crédito. O acesso é liberado assim que o pagamento é confirmado, e renova todo mês. Sem
          fidelidade.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={acao} className="grid gap-5" noValidate>
          {estado.erro && !estado.erros ? <Aviso>{estado.erro}</Aviso> : null}
          <input type="hidden" name="plano" value={plano} />
          <input type="hidden" name="forma" value={forma} />

          <div className="grid gap-3 sm:grid-cols-3">
            {PLANOS_ASSINAVEIS.map((id) => {
              const p = PLANOS[id];
              const ativo = plano === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPlano(id)}
                  aria-pressed={ativo}
                  className={cn(
                    "cartao-vivo grid gap-2 rounded-2xl border p-4 text-left transition-colors",
                    ativo ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{p.nome}</span>
                    {planoAssinado === id && temAssinatura ? (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-mini font-bold text-primary">atual</span>
                    ) : id === "premium" ? (
                      <span className="gradiente-marca rounded-full px-2 py-0.5 text-mini font-bold text-white">Mais escolhido</span>
                    ) : null}
                  </div>
                  {oferta ? (
                    <span className="grid">
                      <span className="text-xs font-semibold text-primary">1º mês com {oferta.desconto}% off</span>
                      <span className="text-xl font-extrabold tracking-tight tabular-nums">
                        {formatarPreco(precoComDesconto(id, oferta.desconto)).replace("/mês", "")}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">depois {formatarPreco(p.preco)}</span>
                    </span>
                  ) : (
                    <span className="grid">
                      <span className="text-xs text-muted-foreground">
                        De <s className="tabular-nums">{formatarPreco(p.precoAnterior).replace("/mês", "")}</s> por
                      </span>
                      <span className="text-xl font-extrabold tracking-tight tabular-nums">{formatarPreco(p.preco)}</span>
                    </span>
                  )}
                  <ul className="grid gap-1 text-xs text-muted-foreground">
                    {p.itens.map((t) => (
                      <li key={t} className="flex items-start gap-1.5">
                        <CheckIcon className="mt-0.5 size-3 shrink-0 text-primary" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Como prefere pagar?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {FORMAS.map(({ id, nome, detalhe, Icone }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={forma === id}
                  onClick={() => setForma(id)}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                    forma === id ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50",
                  )}
                >
                  <Icone className={cn("mt-0.5 size-5 shrink-0", forma === id ? "text-primary" : "text-muted-foreground")} />
                  <span>
                    <span className="flex items-center gap-2 font-semibold">
                      {nome}
                      {formaAtual === id && temAssinatura ? <span className="rounded-full bg-primary/10 px-2 py-0.5 text-mini font-bold text-primary">atual</span> : null}
                    </span>
                    <span className="block text-xs text-muted-foreground">{detalhe}</span>
                  </span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-1.5">
            <Label htmlFor="cpf_cnpj">CPF ou CNPJ</Label>
            <Input
              id="cpf_cnpj"
              name="cpf_cnpj"
              inputMode="numeric"
              autoComplete="off"
              placeholder="000.000.000-00"
              value={documento}
              onChange={(e) => setDocumento(formatarCpfCnpj(e.target.value) || e.target.value.replace(/[^\d.\-/]/g, ""))}
              className="h-toque max-w-xs text-base sm:h-toque"
              aria-invalid={estado.erros?.cpf_cnpj ? true : undefined}
            />
            {estado.erros?.cpf_cnpj?.[0] ? (
              <p className="text-sm text-destructive">{estado.erros.cpf_cnpj[0]}</p>
            ) : (
              <p className="text-xs text-muted-foreground">Obrigatório para emitir a cobrança (exigência do banco). Fica só no seu cadastro de pagamento.</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <BotaoEnviar className="w-auto px-6" textoCarregando="Gerando cobrança..." disabled={mesmoPlano}>
              {soAplicaDesconto ? "Usar meu desconto" : soTrocaForma ? "Trocar forma de pagamento" : temAssinatura ? `Mudar para ${PLANOS[plano].nome}` : `Assinar ${PLANOS[plano].nome}`}
            </BotaoEnviar>
            {estado.ok && estado.linkPagamento && forma !== "PIX" ? (
              <a href={estado.linkPagamento} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-primary underline underline-offset-4">
                <ExternalLinkIcon className="size-4" />
                Abrir página de pagamento
              </a>
            ) : null}
            {mesmoPlano ? <span className="text-xs text-muted-foreground">Este já é o seu plano.</span> : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {forma === "PIX"
              ? "Ao tocar no botão, o código Pix aparece aqui mesmo: é só copiar e colar no app do banco. A confirmação costuma levar menos de um minuto."
              : "Ao tocar no botão, abre a tela segura do Asaas para digitar o cartão. Depois de pagar, volte aqui: a confirmação costuma levar menos de um minuto."}
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
