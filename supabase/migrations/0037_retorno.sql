-- 0037_retorno.sql — lembrete de manutenção / "hora de voltar" (20/12/2026)
--
-- Cada serviço pode ter um prazo de volta (ex.: unha 21 dias, cílios 15). Quando o último atendimento daquele
-- serviço passa do prazo e a cliente não tem nada marcado, ela entra na lista "Hora da manutenção" em Lembretes.
-- No Premium com WhatsApp conectado, a Vaguinha manda a mensagem sozinha (lembretes.ts).
-- O aviso fica registrado no próprio atendimento que gerou o prazo (aviso_retorno_em), então não repete
-- (se o envio automático falhar, aviso_retorno_erro guarda o motivo e ela continua na lista para mandar na mão);
-- quando ela volta, o atendimento novo abre um prazo novo.

alter table public.servicos
  add column if not exists retorno_dias int check (retorno_dias between 3 and 365);

alter table public.agendamentos
  add column if not exists aviso_retorno_em timestamptz,
  add column if not exists aviso_retorno_erro text;

-- Quem já passou do prazo de volta (até 30 dias depois do vencimento; mais que isso não insiste).
create or replace function public.retornos_calcular(p_profissional uuid)
returns table (
  agendamento_id uuid,
  cliente_id     uuid,
  cliente_nome   text,
  telefone       text,
  servico_nome   text,
  retorno_dias   int,
  atendido_em    timestamptz,
  vence_em       timestamptz,
  aviso_erro     text
)
language sql
stable
security definer
set search_path = public
as $$
  with ultimos as (
    select distinct on (a.cliente_id, a.servico_id)
      a.id, a.cliente_id, a.servico_id, a.servico_nome, a.fim, a.aviso_retorno_em, a.aviso_retorno_erro
    from public.agendamentos a
    where a.profissional_id = p_profissional
      and a.tipo = 'atendimento'
      and a.cliente_id is not null
      and a.servico_id is not null
      and a.status in ('agendado', 'concluido')
      and a.fim <= now()
    order by a.cliente_id, a.servico_id, a.inicio desc
  )
  select u.id, u.cliente_id, c.nome, c.telefone, coalesce(s.nome, u.servico_nome), s.retorno_dias, u.fim,
         u.fim + make_interval(days => s.retorno_dias), u.aviso_retorno_erro
  from ultimos u
  join public.servicos s on s.id = u.servico_id and s.retorno_dias is not null and s.ativo
  join public.clientes c on c.id = u.cliente_id
  -- ainda não avisada, ou o envio automático falhou (aí volta para a lista, para mandar na mão)
  where (u.aviso_retorno_em is null or (u.aviso_retorno_erro is not null and u.aviso_retorno_erro <> 'dispensado'))
    and u.fim + make_interval(days => s.retorno_dias) <= now()
    and u.fim + make_interval(days => s.retorno_dias + 30) > now()
    and not exists (
      select 1 from public.agendamentos f
      where f.profissional_id = p_profissional
        and f.cliente_id = u.cliente_id
        and f.tipo = 'atendimento'
        and f.status in ('pendente', 'agendado')
        and f.inicio > now()
    )
  order by 8;
$$;

-- Versão para a profissional logada (tela Lembretes).
create or replace function public.retornos_pendentes()
returns table (
  agendamento_id uuid,
  cliente_id     uuid,
  cliente_nome   text,
  telefone       text,
  servico_nome   text,
  retorno_dias   int,
  atendido_em    timestamptz,
  vence_em       timestamptz,
  aviso_erro     text
)
language sql
stable
security definer
set search_path = public
as $$
  select * from public.retornos_calcular(auth.uid()) where auth.uid() is not null;
$$;

revoke all on function public.retornos_calcular(uuid) from public, anon, authenticated;
revoke all on function public.retornos_pendentes() from public, anon;
grant execute on function public.retornos_calcular(uuid) to service_role;
grant execute on function public.retornos_pendentes() to authenticated, service_role;
