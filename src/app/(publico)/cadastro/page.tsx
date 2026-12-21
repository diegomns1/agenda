import type { Metadata } from "next";
import { FormCadastro } from "@/features/auth/components/FormCadastro";

export const metadata: Metadata = { title: "Criar conta" };

export default function PaginaCadastro() {
  return (
    <>
      <h1 className="mb-1 text-xl font-bold">Crie sua conta no Vaguinha</h1>
      <p className="mb-2 text-sm text-muted-foreground">14 dias grátis, sem cartão. Leva um minuto.</p>
      <p className="mb-5 rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground">
        Terminou o cadastro, a conta já é liberada e o teste começa na hora.
      </p>
      <FormCadastro />
    </>
  );
}
