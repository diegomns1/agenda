import Link from "next/link";
import { LockIcon, SparklesIcon } from "lucide-react";
import { formatarPreco, PLANOS, planoNecessario, type Plano, type Recurso } from "@/lib/planos";
import { linkWhatsApp } from "@/lib/telefone";
import { SUPORTE_WHATSAPP } from "@/lib/constantes";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SoNaWeb } from "@/components/layout/SoNaWeb";

type Props = {
  recurso: Recurso;
  planoAtual: Plano | string;
  titulo: string;
  descricao: string;
  /** Lista curta do que a pessoa ganha ao subir de plano. */
  beneficios?: string[];
};

/** Tela mostrada quando o plano da profissional não inclui o recurso. */
export function BloqueioPlano({ recurso, planoAtual, titulo, descricao, beneficios = [] }: Props) {
  const necessario = planoNecessario(recurso);
  const atual = PLANOS[planoAtual as Plano]?.nome ?? planoAtual;
  const suporte = SUPORTE_WHATSAPP;
  const mensagem = `Olá! Quero mudar meu plano do Vaguinha para o ${necessario.nome}.`;

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
        <p className="text-sm text-muted-foreground">{descricao}</p>
      </div>

      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LockIcon className="size-4 text-primary" />
            Disponível no plano {necessario.nome}
          </CardTitle>
          <CardDescription>
            Seu plano atual é o <strong>{atual}</strong>. O {necessario.nome}
            <SoNaWeb como="span"> custa {formatarPreco(necessario.preco)} e</SoNaWeb> inclui:
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {beneficios.length ? (
            <ul className="grid gap-2 text-sm">
              {beneficios.map((b) => (
                <li key={b} className="flex items-start gap-2">
                  <SparklesIcon className="mt-0.5 size-4 shrink-0 text-primary" />
                  {b}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {/* no app da loja não tem caminho para assinar (ver lib/app-da-loja.ts) */}
            <SoNaWeb>
              <Button asChild>
                <Link href="/assinatura">Mudar para o {necessario.nome}</Link>
              </Button>
              {suporte ? (
                <Button asChild variant="outline">
                  <a href={linkWhatsApp(suporte, mensagem)} target="_blank" rel="noopener noreferrer">
                    Falar com o suporte
                  </a>
                </Button>
              ) : null}
            </SoNaWeb>
            <Button asChild variant="ghost">
              <Link href="/">Voltar</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
