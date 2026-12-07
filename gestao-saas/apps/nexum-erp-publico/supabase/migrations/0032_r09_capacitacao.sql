-- =====================================================================
-- 0032_r09_capacitacao.sql — R09: cadastro de curso de capacitação, com
-- inscrição de empregados limitada pelo número de vagas — validado no
-- código (avaliarInscricaoCurso em motor.ts), não em CHECK.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists curso_capacitacao (
  id              uuid primary key default uuid_generate_v4(),
  tenant_id       uuid not null references tenant (id),
  nome            text not null,
  modalidade      text not null check (modalidade in ('PRESENCIAL', 'EAD', 'SEMIPRESENCIAL')),
  carga_horaria   numeric(6,2) not null check (carga_horaria > 0),
  data_inicio     date not null,
  data_fim        date not null,
  vagas           int not null check (vagas > 0),
  criado_em       timestamptz not null default now()
);

alter table curso_capacitacao enable row level security;
drop policy if exists p_curso_capacitacao_tenant on curso_capacitacao;
create policy p_curso_capacitacao_tenant on curso_capacitacao
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

create table if not exists inscricao_capacitacao (
  id              uuid primary key default uuid_generate_v4(),
  tenant_id       uuid not null references tenant (id),
  curso_id        uuid not null references curso_capacitacao (id),
  empregado_id    uuid not null references empregado (id),
  inscrito_em     timestamptz not null default now(),
  unique (tenant_id, curso_id, empregado_id)
);
create index if not exists idx_inscricao_capacitacao_tenant on inscricao_capacitacao (tenant_id, curso_id);

alter table inscricao_capacitacao enable row level security;
drop policy if exists p_inscricao_capacitacao_tenant on inscricao_capacitacao;
create policy p_inscricao_capacitacao_tenant on inscricao_capacitacao
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
