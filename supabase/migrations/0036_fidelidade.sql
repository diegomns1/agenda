-- =============================================================================
-- 0036_fidelidade.sql — cartão fidelidade digital (20/12/2026)
--   • profiles: liga/desliga, quantos selos para ganhar, qual é o prêmio, desde quando conta
--   • clientes: código do cartão (link público /cartao/<código>, sem login)
--   • fidelidade_movimentos: prêmio usado (selos negativos) e ajustes à mão (+1 / -1)
--   • agendamentos: quando saiu o aviso automático de selo pelo WhatsApp da profissional
--   • funções: cálculo dos selos (núcleo), selos para o painel e cartão público
--
-- Regra do selo: cada atendimento da cliente que já terminou e não foi cancelado nem
-- marcado como falta, a partir da data escolhida. O atendimento em que ela usou o
-- prêmio não conta selo.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists fidelidade_ativa boolean not null default false,
  add column if not exists fidelidade_meta int not null default 10
    check (fidelidade_meta between 3 and 30),
  add column if not exists fidelidade_premio text not null default ''
    check (char_length(fidelidade_premio) <= 80),
  add column if not exists fidelidade_desde date;

-- -----------------------------------------------------------------------------
-- clientes: código do cartão (12 caracteres, difícil de adivinhar)
-- -----------------------------------------------------------------------------
alter table public.clientes
  add column if not exists cartao_codigo text not null
    default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);

create unique index if not exists clientes_cartao_codigo_uidx on public.clientes (cartao_codigo);

-- -----------------------------------------------------------------------------
-- agendamentos: aviso automático de selo
-- -----------------------------------------------------------------------------
alter table public.agendamentos
  add column if not exists aviso_selo_em timestamptz,
  add column if not exists aviso_selo_erro text;

-- -----------------------------------------------------------------------------
-- fidelidade_movimentos
-- -----------------------------------------------------------------------------
create table if not exists public.fidelidade_movimentos (
  id              uuid primary key default gen_random_uuid(),
  profissional_id uuid not null references public.profiles (id) on delete cascade,
  cliente_id      uuid not null references public.clientes (id) on delete cascade,
  tipo            text not null check (tipo in ('premio', 'ajuste')),
  selos           int not null check (selos <> 0 and selos between -30 and 30),
  agendamento_id  uuid references public.agendamentos (id) on delete set null,
  created_at      timestamptz not null default now()
);

create index if not exists fidelidade_movimentos_cliente_idx on public.fidelidade_movimentos (cliente_id);
create index if not exists fidelidade_movimentos_agendamento_idx on public.fidelidade_movimentos (agendamento_id) where agendamento_id is not null;

alter table public.fidelidade_movimentos enable row level security;

drop policy if exists "fidelidade: ver os próprios ou admin" on public.fidelidade_movimentos;
create policy "fidelidade: ver os próprios ou admin"
  on public.fidelidade_movimentos for select
  to authenticated
  using (auth.uid() = profissional_id or public.is_admin());

drop policy if exists "fidelidade: criar os próprios" on public.fidelidade_movimentos;
create policy "fidelidade: criar os próprios"
  on public.fidelidade_movimentos for insert
  to authenticated
  with check (
    auth.uid() = profissional_id
    and exists (select 1 from public.clientes c where c.id = cliente_id and c.profissional_id = auth.uid())
  );

drop policy if exists "fidelidade: apagar os próprios" on public.fidelidade_movimentos;
create policy "fidelidade: apagar os próprios"
  on public.fidelidade_movimentos for delete
  to authenticated
  using (auth.uid() = profissional_id);

-- -----------------------------------------------------------------------------
-- Planos com cartão fidelidade (mesmo nível do link: ver src/lib/planos.ts)
-- -----------------------------------------------------------------------------
create or replace function public.plano_tem_fidelidade(p_plano text)
returns boolean language sql immutable as $$
  select p_plano in ('profissional', 'premium');
$$;

-- -----------------------------------------------------------------------------
-- Núcleo: selos de cada cliente (só para uso interno e da service_role)
-- -----------------------------------------------------------------------------
create or replace function public.fidelidade_calcular(p_profissional uuid, p_clientes uuid[])
returns table (cliente_id uuid, selos int)
language sql
stable
security definer
set search_path = public
as $$
  with cfg as (
    select (p.fidelidade_desde::timestamp at time zone 'America/Sao_Paulo') as desde
    from public.profiles p
    where p.id = p_profissional and p.fidelidade_desde is not null
  ),
  ganhos as (
    select a.cliente_id, count(*)::int as n
    from public.agendamentos a
    join cfg on a.inicio >= cfg.desde
    where a.profissional_id = p_profissional
      and a.cliente_id = any (p_clientes)
      and a.tipo = 'atendimento'
      and a.status in ('agendado', 'concluido')
      and a.fim <= now()
      and not exists (select 1 from public.fidelidade_movimentos m where m.agendamento_id = a.id)
    group by a.cliente_id
  ),
  movs as (
    select m.cliente_id, sum(m.selos)::int as n
    from public.fidelidade_movimentos m
    where m.profissional_id = p_profissional
      and m.cliente_id = any (p_clientes)
    group by m.cliente_id
  )
  select c.id, greatest(0, coalesce(g.n, 0) + coalesce(mv.n, 0))
  from unnest(p_clientes) as c (id)
  left join ganhos g on g.cliente_id = c.id
  left join movs mv on mv.cliente_id = c.id;
$$;

-- -----------------------------------------------------------------------------
-- Painel: selos das clientes da profissional logada
-- -----------------------------------------------------------------------------
create or replace function public.fidelidade_selos(p_clientes uuid[])
returns table (cliente_id uuid, selos int)
language sql
stable
security definer
set search_path = public
as $$
  select f.cliente_id, f.selos
  from public.fidelidade_calcular(auth.uid(), p_clientes) f
  where auth.uid() is not null;
$$;

-- -----------------------------------------------------------------------------
-- Cartão público: o que a cliente vê pelo link (só o primeiro nome dela)
-- -----------------------------------------------------------------------------
create or replace function public.cartao_fidelidade(p_codigo text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_cliente public.clientes%rowtype;
  v_perfil  public.profiles%rowtype;
  v_selos   int;
begin
  if p_codigo is null or p_codigo !~ '^[a-f0-9]{12}$' then
    return null;
  end if;

  select * into v_cliente from public.clientes where cartao_codigo = p_codigo;
  if not found then
    return null;
  end if;

  select * into v_perfil from public.profiles p
  where p.id = v_cliente.profissional_id
    and p.status = 'aprovada'
    and (p.ativa_ate is null or p.ativa_ate >= (now() at time zone 'America/Sao_Paulo')::date)
    and p.fidelidade_ativa
    and p.fidelidade_desde is not null
    and public.plano_tem_fidelidade(p.plano);
  if not found then
    return null;
  end if;

  select f.selos into v_selos from public.fidelidade_calcular(v_perfil.id, array[v_cliente.id]) f;

  return jsonb_build_object(
    'cliente', split_part(trim(v_cliente.nome), ' ', 1),
    'negocio', coalesce(nullif(trim(v_perfil.nome_negocio), ''), v_perfil.nome),
    'logo_url', v_perfil.logo_url,
    'instagram', v_perfil.instagram,
    'cor_primaria', v_perfil.cor_primaria,
    'cor_secundaria', v_perfil.cor_secundaria,
    'slug', case when v_perfil.agendamento_online and public.plano_tem_agendamento_online(v_perfil.plano) then v_perfil.slug end,
    'selos', coalesce(v_selos, 0),
    'meta', v_perfil.fidelidade_meta,
    'premio', v_perfil.fidelidade_premio
  );
end;
$$;

revoke all on function public.fidelidade_calcular(uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.fidelidade_selos(uuid[]) from public, anon;
revoke all on function public.cartao_fidelidade(text) from public;
grant execute on function public.fidelidade_calcular(uuid, uuid[]) to service_role;
grant execute on function public.fidelidade_selos(uuid[]) to authenticated, service_role;
grant execute on function public.cartao_fidelidade(text) to anon, authenticated, service_role;
grant execute on function public.plano_tem_fidelidade(text) to anon, authenticated, service_role;
