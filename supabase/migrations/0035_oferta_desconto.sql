-- =============================================================================
-- 0035_oferta_desconto.sql — campanha de desconto no 1º mês (06/12/2026)
--   Quem terminou o teste sem assinar, ou gerou o pagamento e não pagou, recebe uma oferta
--   (ex.: 50% na primeira mensalidade) válida por alguns dias.
--   * tabela ofertas: uma por profissional. Só o servidor (service_role) cria e muda; a profissional
--     só lê a própria (para o painel mostrar o desconto). Ninguém consegue se dar desconto pelo navegador.
--   * ativacao_envios.tipo passa a aceitar 'oferta' e 'ajuda_teste' (histórico das campanhas, por WhatsApp ou e-mail).
-- =============================================================================

create table if not exists public.ofertas (
  profissional_id  uuid primary key references public.profiles (id) on delete cascade,
  desconto         integer not null default 50 check (desconto between 1 and 90),  -- % na 1ª mensalidade
  valida_ate       timestamptz not null,
  criada_em        timestamptz not null default now(),
  -- a assinatura foi criada (ou trocada) com o valor com desconto
  aplicada_em      timestamptz,
  plano            text,
  -- depois da 1ª mensalidade paga, o valor da assinatura voltou ao preço cheio
  restaurada_em    timestamptz
);

comment on table public.ofertas is 'Desconto na 1ª mensalidade oferecido numa campanha (só o servidor escreve).';

alter table public.ofertas enable row level security;

drop policy if exists "ofertas: ver a própria" on public.ofertas;
create policy "ofertas: ver a própria"
  on public.ofertas for select to authenticated
  using (profissional_id = auth.uid());

alter table public.ativacao_envios
  drop constraint if exists ativacao_envios_tipo_check;

alter table public.ativacao_envios
  add constraint ativacao_envios_tipo_check
  check (tipo in ('ajuda_inicio', 'feedback_teste', 'parou', 'oferta', 'ajuda_teste'));
