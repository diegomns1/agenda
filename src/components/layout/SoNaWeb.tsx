/*
 * Mostrar ou esconder conforme o painel esteja no navegador ou no app da loja (ver lib/app-da-loja.ts).
 * É só CSS (sem estado no React): nada pisca na tela e funciona em componente de servidor.
 * `display: contents` faz o invólucro não mudar o layout (os filhos entram direto no flex/grid de fora).
 */

type Props = { children: React.ReactNode; como?: "div" | "span" | "li" };

/** Preço, "Assinar", "Ver planos": aparece no navegador e some no app da loja. */
export function SoNaWeb({ children, como: Tag = "div" }: Props) {
  return <Tag className="so-na-web contents">{children}</Tag>;
}

/** O texto que fica no lugar, só no app da loja. */
export function SoNoApp({ children, como: Tag = "div" }: Props) {
  return <Tag className="so-no-app contents">{children}</Tag>;
}
