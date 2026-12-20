import type { Metadata } from "next";
import Link from "next/link";
import { SoNaWeb } from "@/components/layout/SoNaWeb";
import { redirect } from "next/navigation";
import { obterPerfil, obterUsuario } from "@/lib/auth";
import { temRecurso } from "@/lib/planos";
import { contarInscricoesPush, listarLembretes, listarRetornos, temServicoComRetorno } from "@/features/lembretes/queries";
import { ListaRetornos } from "@/features/lembretes/components/ListaRetornos";
import { ListaLembretes } from "@/features/lembretes/components/ListaLembretes";
import { AtivarNotificacoes } from "@/features/lembretes/components/AtivarNotificacoes";
import { BloqueioPlano } from "@/components/layout/BloqueioPlano";
import { mensagensDoPerfil } from "@/features/mensagens/modelos";
import { URL_APP } from "@/lib/constantes";
import { podeConectarWhatsappProprio } from "@/features/whatsapp-proprio/acesso";
import { situacaoWhatsapp } from "@/features/whatsapp-proprio/actions";
import { ConectarWhatsapp } from "@/features/whatsapp-proprio/components/ConectarWhatsapp";
import { evolutionConfigurada } from "@/features/whatsapp-proprio/evolution";
import { IconeWhatsApp } from "@/components/marca/IconeWhatsApp";

export const metadata: Metadata = { title: "Lembretes" };

export default async function PaginaLembretes({ searchParams }: PageProps<"/lembretes">) {
  const { agendamento } = await searchParams;
  const perfil = await obterPerfil();
  if (!perfil) redirect("/aguardando-aprovacao");

  if (!temRecurso(perfil.plano, "lembretes")) {
    return (
      <BloqueioPlano
        recurso="lembretes"
        planoAtual={perfil.plano}
        titulo="Lembretes"
        descricao="Avisos automáticos para você e mensagens prontas para quem você atende."
        beneficios={[
          "Notificação no celular 1 dia e 1 hora antes de cada atendimento",
          "Botão que abre o WhatsApp de quem vem, com a mensagem pronta",
          "Lista do que ainda falta avisar, com check de enviado",
          "Hora da manutenção: quem passou do prazo de voltar, com a mensagem pronta",
          "Link para marcarem horário sozinhos",
        ]}
      />
    );
  }

  const usuario = await obterUsuario();
  const zapProprio = podeConectarWhatsappProprio(usuario, perfil);
  const [{ pendentes, avisados }, aparelhos, situacaoZap, retornos, retornoConfigurado] = await Promise.all([
    listarLembretes(),
    contarInscricoesPush(),
    zapProprio ? situacaoWhatsapp() : Promise.resolve(null),
    listarRetornos(),
    temServicoComRetorno(),
  ]);
  const mensagens = mensagensDoPerfil(perfil, URL_APP);

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Lembretes</h1>
        <p className="text-sm text-muted-foreground">
          Atendimentos das próximas 48 horas. Toque em <strong>Enviar lembrete</strong> para abrir o WhatsApp com a mensagem pronta.{" "}
          <Link href="/mensagens" className="underline underline-offset-4">
            Editar mensagens
          </Link>
        </p>
      </div>

      {situacaoZap ? (
        <ConectarWhatsapp inicial={situacaoZap} telefonePerfil={perfil.telefone} />
      ) : evolutionConfigurada() && !temRecurso(perfil.plano, "lembrete_automatico") ? (
        <SoNaWeb>
        <Link
          href="/assinatura"
          className="flex items-start gap-3 rounded-xl border border-dashed p-4 transition-colors hover:bg-muted/50"
        >
          <IconeWhatsApp className="mt-0.5 size-5 shrink-0 text-whatsapp" />
          <span className="grid gap-0.5">
            <span className="text-sm font-semibold">Lembrete sozinho, do seu WhatsApp</span>
            <span className="text-sm text-muted-foreground">
              No Premium, a Vaguinha manda o lembrete para quem está marcado sem você precisar tocar em nada. Ver planos →
            </span>
          </span>
        </Link>
        </SoNaWeb>
      ) : null}

      <ListaLembretes
        pendentes={pendentes}
        avisados={avisados}
        mensagens={mensagens}
        destaqueId={typeof agendamento === "string" ? agendamento : null}
      />

      <ListaRetornos retornos={retornos} mensagens={mensagens} configurado={retornoConfigurado} />

      <AtivarNotificacoes aparelhos={aparelhos} />
    </div>
  );
}
