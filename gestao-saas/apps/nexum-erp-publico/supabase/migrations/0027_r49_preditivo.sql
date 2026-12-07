-- =====================================================================
-- 0027_r49_preditivo.sql — R49: dashboards preditivos (escopo ampliado,
-- ver POC-PLANO.md seção 9, DECISION-011).
--
-- R25/R38 (já no backlog) são descritivos ou de tempo real; aqui é
-- capacidade preditiva de verdade: regressão linear sobre uma série
-- histórica arbitrária, projetando N períodos futuros e classificando a
-- tendência (crescente/decrescente/estável) — tudo calculado no código
-- (motor.ts) a partir dos pontos reais informados, nunca hardcoded.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists serie_preditiva (
  id              uuid primary key default uuid_generate_v4(),
  tenant_id       uuid not null references tenant (id),
  nome            text not null,
  pontos          jsonb not null, -- PontoSerie[] = [{periodo: "AAAA-MM", valor}], em ordem cronológica
  periodos_futuros int not null check (periodos_futuros > 0),
  criado_em       timestamptz not null default now(),
  unique (tenant_id, nome)
);

alter table serie_preditiva enable row level security;
drop policy if exists p_serie_preditiva_tenant on serie_preditiva;
create policy p_serie_preditiva_tenant on serie_preditiva
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
