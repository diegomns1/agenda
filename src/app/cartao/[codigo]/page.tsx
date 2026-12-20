import type { Metadata } from "next";
import { AtSignIcon, CalendarPlusIcon, GiftIcon, SparklesIcon } from "lucide-react";
import { obterCartaoPublico } from "@/features/fidelidade/queries";
import { situacaoDoCartao, textoDoPremio } from "@/features/fidelidade/regras";
import { CartaoSelos } from "@/features/fidelidade/components/CartaoSelos";
import { LogoVaguinha } from "@/components/marca/LogoVaguinha";
import { iniciais } from "@/lib/texto";

/*
 * Cartão fidelidade da cliente (20/12/2026): link público, sem login, com o código da cliente.
 * Mostra só o primeiro nome dela, os selos e o prêmio. Os dados vêm da função cartao_fidelidade (migração 0036).
 */

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ codigo: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { codigo } = await params;
  const c = await obterCartaoPublico(codigo);
  const titulo = c ? `Cartão fidelidade · ${c.negocio}` : "Cartão fidelidade";
  return {
    title: titulo,
    description: c ? `${c.selos >= c.meta ? "Cartão completo!" : `${Math.min(c.selos, c.meta)} de ${c.meta} selos`} · Prêmio: ${textoDoPremio(c.premio)}` : undefined,
    robots: { index: false, follow: false },
    openGraph: { title: titulo, images: c?.logo_url ? [c.logo_url] : undefined },
  };
}

export default async function PaginaCartao({ params }: Props) {
  const { codigo } = await params;
  const c = await obterCartaoPublico(codigo);

  if (!c) {
    return (
      <div className="fundo-aurora flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <GiftIcon className="size-7" />
        </div>
        <h1 className="text-xl font-bold">Cartão indisponível</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Este cartão fidelidade não existe ou foi desativado. Fale diretamente com a profissional.
        </p>
        <LogoVaguinha className="mt-6 h-6 opacity-60" />
      </div>
    );
  }

  const s = situacaoDoCartao(c.selos, c.meta);
  const premio = textoDoPremio(c.premio);
  const estilo = {
    "--primary": c.cor_primaria,
    "--ring": c.cor_primaria,
    "--vinho": c.cor_primaria,
    "--rosa": c.cor_secundaria,
    "--background": c.cor_secundaria,
  } as React.CSSProperties;

  return (
    <div style={estilo} className="fundo-aurora flex flex-1 flex-col bg-background">
      <main className="mx-auto w-full max-w-md flex-1 px-4 pt-8 pb-10">
        <header className="surgir flex flex-col items-center text-center">
          <div className="flex size-20 items-center justify-center overflow-hidden rounded-full bg-white shadow-lg shadow-black/5 ring-4 ring-primary/30">
            {c.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- logo enviada pela profissional (bucket público)
              <img src={c.logo_url} alt={c.negocio} className="size-full object-contain" />
            ) : (
              <span className="text-2xl font-extrabold text-primary">{iniciais(c.negocio)}</span>
            )}
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">{c.negocio}</h1>
          {c.instagram ? (
            <a
              href={`https://instagram.com/${c.instagram}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
            >
              <AtSignIcon className="size-3.5" />
              {c.instagram}
            </a>
          ) : null}
        </header>

        <section className="surgir surgir-atraso-1 mt-6 rounded-3xl bg-card/90 p-5 shadow-xl shadow-black/5 ring-1 ring-black/5 backdrop-blur sm:p-6">
          <p className="text-center text-sm font-semibold tracking-wide text-primary uppercase">Cartão fidelidade</p>
          <h2 className="mt-1 text-center text-xl font-bold">
            {c.cliente ? `Oi, ${c.cliente}!` : "Seu cartão"}
          </h2>

          <CartaoSelos selos={c.selos} meta={c.meta} className="mt-5" />

          <div className="mt-5 rounded-2xl bg-primary/10 px-4 py-3 text-center">
            {s.completo ? (
              <>
                <p className="flex items-center justify-center gap-1.5 text-lg font-bold text-primary">
                  <SparklesIcon className="size-5" />
                  Cartão completo!
                </p>
                <p className="mt-0.5 text-sm">
                  Na próxima visita você ganha: <strong>{premio}</strong>
                </p>
              </>
            ) : (
              <>
                <p className="text-lg font-bold">
                  {s.preenchidos} de {c.meta} selos
                </p>
                <p className="mt-0.5 text-sm">
                  {s.faltam === 1 ? "Falta só 1" : `Faltam ${s.faltam}`} para ganhar: <strong>{premio}</strong>
                </p>
              </>
            )}
          </div>

          <p className="mt-4 text-center text-xs text-muted-foreground">Cada atendimento vale 1 selo. Os selos entram sozinhos depois do horário.</p>

          {c.slug ? (
            <a
              href={`/p/${c.slug}`}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-base font-semibold text-primary-foreground shadow-md transition-opacity hover:opacity-90"
            >
              <CalendarPlusIcon className="size-5" />
              Marcar meu próximo horário
            </a>
          ) : null}
        </section>

        <footer className="surgir surgir-atraso-2 mt-8 flex flex-col items-center gap-1 text-xs text-muted-foreground">
          <span>Cartão fidelidade por</span>
          <a href="https://vaguinha.app" target="_blank" rel="noopener noreferrer" className="opacity-80 hover:opacity-100">
            <LogoVaguinha className="h-5" />
          </a>
        </footer>
      </main>
    </div>
  );
}
