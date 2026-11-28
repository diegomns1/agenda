import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeftIcon } from "lucide-react";
import { obterPerfil } from "@/lib/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PedirExclusao } from "@/features/perfil/components/PedirExclusao";

export const metadata: Metadata = { title: "Apagar minha conta" };

/** Pedir a exclusão da conta de dentro do painel (exigência da Google Play, 28/11/2026). */
export default async function PaginaApagarConta() {
  const perfil = await obterPerfil();
  if (!perfil) redirect("/aguardando-aprovacao");

  return (
    <div className="grid gap-5">
      <div>
        <Link href="/perfil" className="-ml-1 inline-flex min-h-toque items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ChevronLeftIcon className="size-4" />
          Perfil
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Apagar minha conta</h1>
        <p className="text-sm text-muted-foreground">Peça para apagar a sua conta e os seus dados do Vaguinha.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>O que é apagado</CardTitle>
          <CardDescription>
            A conta, a agenda, os clientes, os serviços, as mensagens e a sua logo. Fazemos isso em até 30 dias e avisamos no seu
            e-mail. Registros de pagamento podem ser guardados pelo prazo que a lei exige.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <p className="text-sm text-muted-foreground">
            Se você tem assinatura, ela é cancelada junto e nada mais é cobrado.
          </p>
          <PedirExclusao />
        </CardContent>
      </Card>
    </div>
  );
}
