-- =====================================================================
-- 0034_r13_dependente.sql — R13: cadastro de dependente do empregado
-- (para fins de IRRF/benefícios). Dado informado na hora, sem base
-- pré-alimentada (cláusula 5.5).
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists dependente (
  id                uuid primary key default uuid_generate_v4(),
  tenant_id         uuid not null references tenant (id),
  empregado_id      uuid not null references empregado (id),
  nome              text not null,
  data_nascimento   date not null,
  parentesco        text not null check (parentesco in ('FILHO', 'CONJUGE', 'ENTEADO', 'OUTRO')),
  criado_em         timestamptz not null default now()
);
create index if not exists idx_dependente_tenant on dependente (tenant_id, empregado_id);

alter table dependente enable row level security;
drop policy if exists p_dependente_tenant on dependente;
create policy p_dependente_tenant on dependente
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
