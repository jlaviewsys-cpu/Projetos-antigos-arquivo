-- =====================================================================
-- 0035_r12_beneficiario_reembolso.sql — R12: cadastro de beneficiário e
-- envio de documento para reembolso. Documento guardado como base64 +
-- metadados (sem bucket de storage configurado neste demo).
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists beneficiario (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  empregado_id  uuid not null references empregado (id),
  nome          text not null,
  cpf           text not null,
  tipo          text not null check (tipo in ('TITULAR', 'DEPENDENTE')),
  criado_em     timestamptz not null default now()
);
create index if not exists idx_beneficiario_tenant on beneficiario (tenant_id, empregado_id);

create table if not exists solicitacao_reembolso (
  id                uuid primary key default uuid_generate_v4(),
  tenant_id         uuid not null references tenant (id),
  beneficiario_id   uuid not null references beneficiario (id),
  descricao         text not null,
  valor             numeric(12,2) not null,
  documento_nome    text not null,
  documento_tipo    text not null,
  documento_base64  text not null,
  status            text not null default 'PENDENTE' check (status in ('PENDENTE', 'APROVADO', 'REJEITADO')),
  criado_em         timestamptz not null default now()
);
create index if not exists idx_solicitacao_reembolso_tenant on solicitacao_reembolso (tenant_id, beneficiario_id);

alter table beneficiario enable row level security;
drop policy if exists p_beneficiario_tenant on beneficiario;
create policy p_beneficiario_tenant on beneficiario
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

alter table solicitacao_reembolso enable row level security;
drop policy if exists p_solicitacao_reembolso_tenant on solicitacao_reembolso;
create policy p_solicitacao_reembolso_tenant on solicitacao_reembolso
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
