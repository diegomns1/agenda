-- =============================================================================
-- 0038_teste_profissional.sql — o teste grátis passa a ter os recursos do Profissional (21/12/2026)
--   Link de agendamento e cartão fidelidade valem também para plano = 'teste' (enquanto o teste não vence:
--   as funções públicas já conferem ativa_ate). Motivo: 93% das contas paravam no 1º dia; sem o link, nenhuma
--   cliente marcava e nada trazia a profissional de volta. No app: src/lib/planos.ts (teste no nível 2).
-- =============================================================================

create or replace function public.plano_tem_agendamento_online(p_plano text)
returns boolean language sql immutable as $$
  select p_plano in ('teste', 'profissional', 'premium');
$$;

create or replace function public.plano_tem_fidelidade(p_plano text)
returns boolean language sql immutable as $$
  select p_plano in ('teste', 'profissional', 'premium');
$$;

comment on column public.profiles.plano is
  'teste (5 dias, recursos do profissional) | essencial | profissional | premium (ver src/lib/planos.ts)';
