import { NextResponse } from "next/server";
import { criarClienteServidor } from "@/lib/supabase/server";
import { formatarData, horaDe, hojeISO } from "@/lib/datas";

/**
 * "Baixar meus dados" (direito de portabilidade da LGPD): planilha com as clientes ou com os atendimentos da profissional
 * logada. Usa a sessão dela, então as regras do banco (RLS) garantem que só saem os dados dela.
 * Formato: CSV com ponto e vírgula e acentos certos, que o Excel e o Google Planilhas abrem direto.
 */

const POR_PAGINA = 1000;

const SITUACAO: Record<string, string> = {
  pendente: "Aguardando confirmação",
  agendado: "Agendado",
  concluido: "Concluído",
  cancelado: "Cancelado",
  faltou: "Faltou",
};

function celula(valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  let texto = String(valor).replace(/\r?\n/g, " ");
  // evita que o Excel trate o texto como fórmula
  if (/^[=+\-@]/.test(texto)) texto = `'${texto}`;
  return /[;"]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

function planilha(cabecalho: string[], linhas: unknown[][]): string {
  return "\uFEFF" + [cabecalho, ...linhas].map((l) => l.map(celula).join(";")).join("\r\n") + "\r\n";
}

function telefone(t: string | null) {
  if (!t) return "";
  const d = t.startsWith("55") ? t.slice(2) : t;
  return d.length >= 10 ? `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` : t;
}

export async function GET(_: Request, { params }: { params: Promise<{ tipo: string }> }) {
  const { tipo } = await params;
  if (tipo !== "clientes" && tipo !== "atendimentos") return NextResponse.json({ erro: "Não encontrado" }, { status: 404 });

  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ erro: "Entre na sua conta para baixar os dados." }, { status: 401 });

  let conteudo: string;
  if (tipo === "clientes") {
    const linhas: unknown[][] = [];
    for (let de = 0; ; de += POR_PAGINA) {
      const { data, error } = await supabase
        .from("clientes")
        .select("nome, telefone, observacoes, created_at")
        .eq("profissional_id", user.id)
        .order("nome")
        .range(de, de + POR_PAGINA - 1);
      if (error) return NextResponse.json({ erro: "Não foi possível montar a planilha. Tente de novo." }, { status: 500 });
      linhas.push(...data.map((c) => [c.nome, telefone(c.telefone), c.observacoes, formatarData(c.created_at)]));
      if (data.length < POR_PAGINA) break;
    }
    conteudo = planilha(["Nome", "WhatsApp", "Observações", "Cadastrada em"], linhas);
  } else {
    const linhas: unknown[][] = [];
    for (let de = 0; ; de += POR_PAGINA) {
      const { data, error } = await supabase
        .from("agendamentos")
        .select("inicio, fim, cliente_nome, servico_nome, valor, status, origem, observacoes")
        .eq("profissional_id", user.id)
        .eq("tipo", "atendimento")
        .order("inicio", { ascending: false })
        .range(de, de + POR_PAGINA - 1);
      if (error) return NextResponse.json({ erro: "Não foi possível montar a planilha. Tente de novo." }, { status: 500 });
      linhas.push(
        ...data.map((a) => [
          formatarData(a.inicio),
          horaDe(a.inicio),
          horaDe(a.fim),
          a.cliente_nome,
          a.servico_nome,
          a.valor === null ? "" : Number(a.valor).toFixed(2).replace(".", ","),
          SITUACAO[a.status] ?? a.status,
          a.origem === "online" ? "Link de agendamento" : "Painel",
          a.observacoes,
        ]),
      );
      if (data.length < POR_PAGINA) break;
    }
    conteudo = planilha(["Data", "Início", "Fim", "Cliente", "Serviço", "Valor (R$)", "Situação", "Marcado pelo", "Observações"], linhas);
  }

  return new NextResponse(conteudo, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="vaguinha-${tipo}-${hojeISO()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
