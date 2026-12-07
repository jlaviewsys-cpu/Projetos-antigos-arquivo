-- =====================================================================
-- 0037_r30_lgpd_anonimizacao.sql — R30: anonimização/exclusão lógica de
-- um registro indicado (LGPD). Guarda o antes/depois para relatório de
-- auditoria da execução, além do audit_log genérico.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists anonimizacao_lgpd (
  id                  uuid primary key default uuid_generate_v4(),
  tenant_id           uuid not null references tenant (id),
  entidade            text not null check (entidade in ('empregado', 'dependente', 'beneficiario')),
  entidade_id         uuid not null,
  campos              text[] not null,
  valores_anteriores  jsonb not null,
  executado_em        timestamptz not null default now()
);
create index if not exists idx_anonimizacao_lgpd_tenant on anonimizacao_lgpd (tenant_id, entidade, entidade_id);

alter table anonimizacao_lgpd enable row level security;
drop policy if exists p_anonimizacao_lgpd_tenant on anonimizacao_lgpd;
create policy p_anonimizacao_lgpd_tenant on anonimizacao_lgpd
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
