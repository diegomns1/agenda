import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obterPerfil, situacaoDaConta } from "@/lib/auth";
import { asaasConfigurado, ambienteAsaas, ErroAsaas, obterAssinatura, obterPix } from "@/lib/asaas";
import { formatarData, formatarDataISO, hojeISO } from "@/lib/datas";
import { PLANOS } from "@/lib/planos";
import { listarCobrancas } from "@/features/assinatura/queries";
import { mensalidadeAPagar } from "@/features/assinatura/regras";
import { EscolherPlano } from "@/features/assinatura/components/EscolherPlano";
import { HistoricoCobrancas } from "@/features/assinatura/components/HistoricoCobrancas";
import { PagarComPix } from "@/features/assinatura/components/PagarComPix";
import { AcoesAssinatura } from "@/features/assinatura/components/AcoesAssinatura";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SoNaWeb, SoNoApp } from "@/components/layout/SoNaWeb";
import { SUPORTE_WHATSAPP } from "@/lib/constantes";
import { linkWhatsApp } from "@/lib/telefone";
import { ofertaParaUsar } from "@/features/campanhas/oferta";

export const metadata: Metadata = { title: "Assinatura" };

export default async function PaginaAssinatura() {
  const perfil = await obterPerfil();
  if (!perfil) redirect("/aguardando-aprovacao");

  const situacao = situacaoDaConta(perfil);
  const configurado = asaasConfigurado();
  const cobrancas = configurado ? await listarCobrancas() : [];
  // forma de pagamento da assinatura atual (Pix ou cartão), para já vir marcada
  let naoExisteMais = false; // o Asaas respondeu "não encontrada"
  const assinatura =
    configurado && perfil.asaas_subscription_id
      ? await obterAssinatura(perfil.asaas_subscription_id).catch((e) => {
          if (e instanceof ErroAsaas && e.status === 404) naoExisteMais = true;
          return null;
        })
      : null;
  // Assinatura apagada ou encerrada direto no Asaas (16/11/2026): para o painel é como não ter assinatura.
  // Sem isto a tela dizia "Este já é o seu plano" e travava o botão: a pessoa não conseguia assinar de novo.
  // (Se a consulta ao Asaas falhou por outro motivo, `assinatura` é null e vale o que está guardado no perfil.)
  const encerrada = naoExisteMais || Boolean(assinatura && (assinatura.deleted || assinatura.status !== "ACTIVE"));
  const temAssinatura = Boolean(perfil.asaas_subscription_id) && !encerrada;
  const formaAtual = encerrada ? null : assinatura?.billingType === "CREDIT_CARD" ? "CREDIT_CARD" : assinatura?.billingType === "PIX" ? "PIX" : null;
  const hoje = hojeISO();
  // campanha de desconto (06/12/2026): 50% na 1ª mensalidade, por alguns dias
  const oferta = configurado ? await ofertaParaUsar(perfil.id).catch(() => null) : null;
  const emTeste = perfil.plano === "teste";
  const planoAtual = PLANOS[perfil.plano];
  // mensalidade em aberto que vence primeiro (as da assinatura encerrada não valem mais: o link delas não existe)
  const pendente = mensalidadeAPagar(cobrancas.filter((c) => !(encerrada && c.assinatura_id === perfil.asaas_subscription_id)));
  // mensalidade por Pix: o código aparece aqui mesmo (abrir a página do Asaas falhava no celular)
  const pix = pendente && pendente.forma === "PIX" && configurado ? await obterPix(pendente.asaas_id).catch(() => null) : null;
  // No app da Google Play (ver lib/app-da-loja.ts) a página só mostra o plano e a validade: sem preço nem pagamento.
  const textoNoApp =
    situacao === "vencida"
      ? `${emTeste ? "Seu teste grátis terminou" : "Seu acesso terminou"} em ${formatarDataISO(perfil.ativa_ate!)}. Nada foi apagado: clientes, serviços e horários continuam guardados.`
      : emTeste
        ? `Teste grátis${perfil.ativa_ate ? ` até ${formatarDataISO(perfil.ativa_ate)}` : ""}, com os recursos do Profissional: link de agendamento, lembretes e cartão fidelidade.`
        : perfil.ativa_ate
          ? `Acesso liberado até ${formatarDataISO(perfil.ativa_ate)}.`
          : "Acesso liberado.";

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Assinatura</h1>
        <p className="text-sm text-muted-foreground">Seu plano, a validade do acesso e as mensalidades.</p>
      </div>

      {/* Situação atual */}
      <Card className={situacao === "vencida" ? "border-destructive/40" : undefined}>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            Plano {planoAtual.nome}
            {situacao === "vencida" ? (
              <Badge variant="destructive">Vencida</Badge>
            ) : temAssinatura ? (
              <Badge>Assinatura ativa</Badge>
            ) : emTeste ? (
              <Badge variant="secondary">Teste grátis</Badge>
            ) : null}
          </CardTitle>
          <SoNoApp>
            <CardDescription>{textoNoApp}</CardDescription>
          </SoNoApp>
          <SoNaWeb>
          <CardDescription>
            {situacao === "vencida"
              ? emTeste
                ? `Seu teste grátis terminou em ${formatarDataISO(perfil.ativa_ate!)}. Escolha um plano abaixo para continuar usando a agenda. Nada foi apagado.`
                : `Seu acesso venceu em ${formatarDataISO(perfil.ativa_ate!)}. Pague a mensalidade para voltar a usar a agenda.`
              : emTeste
                ? `Teste grátis${perfil.ativa_ate ? ` até ${formatarDataISO(perfil.ativa_ate)}` : ""}, com os recursos do Profissional: link de agendamento, lembretes e cartão fidelidade. Assine para continuar depois do teste.`
                : perfil.ativa_ate
                  ? `Acesso liberado até ${formatarDataISO(perfil.ativa_ate)}${perfil.ativa_ate >= hoje ? "" : " (vencido)"}.`
                  : "Sem data de término definida."}
          </CardDescription>
          </SoNaWeb>
        </CardHeader>
        <SoNaWeb>
        {pendente && pix?.payload ? (
          <CardContent>
            <PagarComPix
              asaasId={pendente.asaas_id}
              valor={Number(pendente.valor)}
              vencimento={pendente.vencimento}
              codigo={pix.payload}
              qr={pix.encodedImage ?? null}
              link={pendente.link}
            />
          </CardContent>
        ) : pendente ? (
          <CardContent>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-aviso-borda/60 bg-aviso px-3 py-2.5 text-sm text-aviso-texto">
              <span>
                Mensalidade de <strong>R$ {Number(pendente.valor).toFixed(2).replace(".", ",")}</strong> com vencimento em{" "}
                <strong>{formatarDataISO(pendente.vencimento)}</strong> aguardando pagamento.
              </span>
              {pendente.link ? (
                <a href={pendente.link} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline underline-offset-4">
                  Pagar agora
                </a>
              ) : null}
            </div>
          </CardContent>
        ) : null}
        </SoNaWeb>
        {situacao === "vencida" && SUPORTE_WHATSAPP ? (
          <SoNoApp>
            <CardContent>
              <a
                href={linkWhatsApp(SUPORTE_WHATSAPP, `Olá! Sou ${perfil.nome} e preciso de ajuda com a minha conta do Vaguinha.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-semibold text-primary underline underline-offset-4"
              >
                Falar com o suporte
              </a>
            </CardContent>
          </SoNoApp>
        ) : null}
      </Card>

      <SoNaWeb>
      {!configurado ? (
        <Card>
          <CardHeader>
            <CardTitle>Pagamento online em breve</CardTitle>
            <CardDescription>
              A assinatura pelo painel ainda não está ativa. Por enquanto, a renovação é combinada direto com o suporte (Pix) e liberada
              manualmente.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          {oferta ? (
            <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-base font-bold text-primary">{oferta.desconto}% de desconto no seu primeiro mês</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Vale até {formatarData(oferta.validaAte, "dd/MM")}, em qualquer plano. Os preços abaixo já estão com o desconto; a partir
                do segundo mês a mensalidade volta ao valor normal.
                {pendente && !oferta.planoAplicado ? " Sua cobrança em aberto ainda está no valor cheio: toque no botão lá embaixo para ela sair com o desconto." : ""}
              </p>
            </div>
          ) : null}
          <EscolherPlano
            oferta={oferta}
            planoAtual={perfil.plano}
            planoAssinado={perfil.plano_assinado}
            cpfCnpj={perfil.cpf_cnpj}
            temAssinatura={temAssinatura}
            formaAtual={formaAtual}
          />
          <AcoesAssinatura temAssinatura={temAssinatura} ativaAte={perfil.ativa_ate} />
          <HistoricoCobrancas cobrancas={cobrancas} aPagar={pendente?.id ?? null} hoje={hoje} />
          {ambienteAsaas() === "sandbox" ? (
            <p className="text-xs text-muted-foreground">Ambiente de testes do Asaas: nenhuma cobrança real é feita.</p>
          ) : null}
        </>
      )}
      </SoNaWeb>
    </div>
  );
}
