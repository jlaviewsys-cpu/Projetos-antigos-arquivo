-- =====================================================================
-- 0033_r10_avaliacao_desempenho.sql — R10: processo de avaliação de
-- desempenho do empregado (genérica — diferente do R46, que é o
-- instrumento comportamental DISC específico). Critérios e pesos vêm
-- de dado arbitrário informado na hora; a nota final é uma média
-- ponderada calculada no código (calcularNotaFinal em motor.ts).
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists avaliacao_desempenho (
  id              uuid primary key default uuid_generate_v4(),
  tenant_id       uuid not null references tenant (id),
  empregado_id    uuid not null references empregado (id),
  avaliador_nome  text not null,
  periodo         text not null, -- ex.: "2026-S1", "2026-Q3"
  criterios       jsonb not null, -- [{nome, nota (0-10), peso}]
  nota_final      numeric(4,2) not null,
  criado_em       timestamptz not null default now()
);
create index if not exists idx_avaliacao_desempenho_tenant on avaliacao_desempenho (tenant_id, empregado_id);

alter table avaliacao_desempenho enable row level security;
drop policy if exists p_avaliacao_desempenho_tenant on avaliacao_desempenho;
create policy p_avaliacao_desempenho_tenant on avaliacao_desempenho
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
