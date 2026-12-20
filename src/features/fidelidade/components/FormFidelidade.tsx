"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { LockIcon } from "lucide-react";
import { SoNaWeb } from "@/components/layout/SoNaWeb";
import { Aviso } from "@/components/formulario/Aviso";
import { BotaoEnviar } from "@/components/formulario/BotaoEnviar";
import { Campo } from "@/components/formulario/Campo";
import { ESTADO_INICIAL, type EstadoForm } from "@/components/formulario/tipos";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { salvarFidelidade } from "../actions";
import { MAX_PREMIO, textoDoPremio } from "../regras";
import { CartaoSelos } from "./CartaoSelos";

async function salvarComToast(estado: EstadoForm, formData: FormData) {
  const r = await salvarFidelidade(estado, formData);
  if (r.ok && r.mensagem) toast.success(r.mensagem);
  else if (r.erro) toast.error(r.erro);
  return r;
}

const METAS = [5, 6, 8, 10, 12, 15, 20];

type Props = {
  ativa: boolean;
  meta: number;
  premio: string;
  /** "AAAA-MM-DD"; vazio na primeira vez (a tela sugere hoje) */
  desde: string;
  hoje: string;
  permitido: boolean;
};

export function FormFidelidade({ ativa: ativaInicial, meta: metaInicial, premio: premioInicial, desde, hoje, permitido }: Props) {
  const [estado, acao, salvando] = useActionState(salvarComToast, ESTADO_INICIAL);
  const [ativa, setAtiva] = useState(ativaInicial);
  const [meta, setMeta] = useState(metaInicial);
  const [premio, setPremio] = useState(premioInicial);
  const metas = METAS.includes(metaInicial) ? METAS : [...METAS, metaInicial].sort((a, b) => a - b);

  return (
    // onSubmit (e não action=) para o Switch não voltar ao valor inicial depois de salvar (mesmo motivo do FormPerfil)
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        startTransition(() => acao(dados));
      }}
      className="grid gap-5"
      noValidate
    >
      {estado.erro ? <Aviso>{estado.erro}</Aviso> : null}

      {!permitido ? (
        <div className="flex items-start gap-3 rounded-xl border border-dashed px-3 py-3 text-sm">
          <LockIcon className="mt-0.5 size-4 shrink-0 text-primary" />
          <p>
            Disponível a partir do plano <strong>Profissional</strong>.{" "}
            <SoNaWeb como="span">
              <Link href="/assinatura" className="underline underline-offset-4">
                Ver planos
              </Link>
            </SoNaWeb>
          </p>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Regra do cartão</CardTitle>
          <CardDescription>Cada atendimento vira um selo sozinho. Você não precisa carimbar nada.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
            <Label htmlFor="ativa" className="font-medium">
              Cartão fidelidade ligado
            </Label>
            <Switch id="ativa" name="ativa" checked={ativa} onCheckedChange={setAtiva} disabled={!permitido} />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="meta">Quantos atendimentos para ganhar o prêmio</Label>
            <select
              id="meta"
              name="meta"
              value={meta}
              onChange={(e) => setMeta(Number(e.target.value))}
              className="h-toque rounded-lg border border-input bg-background px-3 text-base sm:h-toque"
            >
              {metas.map((m) => (
                <option key={m} value={m}>
                  {m} atendimentos
                </option>
              ))}
            </select>
            {estado.erros?.meta?.[0] ? <p className="text-sm text-destructive">{estado.erros.meta[0]}</p> : null}
          </div>

          <Campo
            rotulo="O que a cliente ganha"
            nome="premio"
            value={premio}
            onChange={(e) => setPremio(e.target.value)}
            maxLength={MAX_PREMIO}
            placeholder="Ex.: 1 manicure grátis"
            erros={estado.erros?.premio}
            dica="Aparece no cartão e nas mensagens."
          />

          <Campo
            rotulo="Contar atendimentos a partir de"
            nome="desde"
            type="date"
            defaultValue={estado.valores?.desde ?? (desde || hoje)}
            max={hoje}
            erros={estado.erros?.desde}
            dica="Escolha uma data antiga se quiser que os atendimentos que já aconteceram também contem."
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Como a cliente vê</CardTitle>
          <CardDescription>Cada cliente tem o próprio link. Você manda pelo WhatsApp na ficha dela.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="rounded-2xl border bg-primary/5 p-4">
            <p className="mb-3 text-center text-sm font-semibold">Exemplo com 3 selos</p>
            <CartaoSelos selos={3} meta={meta} />
            <p className="mt-3 text-center text-sm text-muted-foreground">
              Faltam {Math.max(meta - 3, 0)} para ganhar: <strong className="text-foreground">{textoDoPremio(premio)}</strong>
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            No plano Premium, com o seu WhatsApp conectado em Lembretes, a cliente recebe sozinha uma mensagem com o cartão depois de cada
            atendimento.
          </p>
        </CardContent>
      </Card>

      <div className="sticky bottom-20 z-10 md:bottom-4">
        <BotaoEnviar carregando={salvando} textoCarregando="Salvando..." className="shadow-lg" disabled={!permitido}>
          Salvar
        </BotaoEnviar>
      </div>
    </form>
  );
}
