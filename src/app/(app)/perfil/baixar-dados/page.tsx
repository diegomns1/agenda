import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDaysIcon, ChevronLeftIcon, DownloadIcon, UsersIcon } from "lucide-react";
import { obterPerfil } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Baixar meus dados" };

/** Portabilidade (LGPD): a profissional baixa as clientes e os atendimentos em planilha, sem precisar pedir por e-mail. */
export default async function PaginaBaixarDados() {
  const perfil = await obterPerfil();
  if (!perfil) redirect("/aguardando-aprovacao");

  const opcoes = [
    {
      href: "/api/exportar/clientes",
      Icone: UsersIcon,
      titulo: "Clientes",
      texto: "Nome, WhatsApp, observações e data de cadastro de cada cliente.",
    },
    {
      href: "/api/exportar/atendimentos",
      Icone: CalendarDaysIcon,
      titulo: "Atendimentos",
      texto: "Todos os horários marcados: data, cliente, serviço, valor e situação.",
    },
  ];

  return (
    <div className="grid gap-5">
      <div>
        <Link href="/perfil" className="-ml-1 inline-flex min-h-toque items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ChevronLeftIcon className="size-4" />
          Perfil
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Baixar meus dados</h1>
        <p className="text-sm text-muted-foreground">
          Os dados são seus. Baixe uma planilha quando quiser, para guardar ou levar para outro lugar.
        </p>
      </div>

      {opcoes.map(({ href, Icone, titulo, texto }) => (
        <Card key={href}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Icone className="size-5 text-primary" />
              {titulo}
            </CardTitle>
            <CardDescription>{texto}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="min-h-toque w-full sm:w-auto">
              <a href={href} download>
                <DownloadIcon />
                Baixar planilha
              </a>
            </Button>
          </CardContent>
        </Card>
      ))}

      <p className="text-sm text-muted-foreground">
        A planilha abre no Excel, no Google Planilhas e no app de planilhas do celular.
      </p>
    </div>
  );
}
