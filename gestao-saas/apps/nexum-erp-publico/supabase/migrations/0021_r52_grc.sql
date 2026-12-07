-- =====================================================================
-- 0021_r52_grc.sql — R52: GRC (governança, riscos e compliance) como
-- módulo dedicado — escopo ampliado, ver POC-PLANO.md seção 9,
-- DECISION-011.
--
-- Une numa só tela peças hoje soltas do backlog:
-- - R21 (portal do fornecedor): cadastro do fornecedor + envio de
--   documentos (NF, CND) — habilitação calculada no código a partir da
--   validade do documento (avaliarHabilitacaoFornecedor em motor.ts),
--   não em CHECK.
-- - R34 (trilha de auditoria): não precisa de tabela nova — audit_log já
--   é gravado por TODO módulo desde a fundação; este módulo só expõe uma
--   tela de consulta (filtro por entidade/entidade_id).
--
-- R40/R41 (segregação de ambiente Homolog×Produção, promoção de config)
-- ficam em BACKLOG nesta sessão — são decisão de infraestrutura (qual
-- projeto Supabase/Vercel usar em cada ambiente), não uma tela ou regra
-- de negócio; mesma natureza do R35 (SSO), já deferido antes.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists fornecedor (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  nome          text not null,
  cnpj          text not null,
  status        text not null default 'PENDENTE' check (status in ('HABILITADO', 'PENDENTE', 'INABILITADO')),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (tenant_id, cnpj)
);

drop trigger if exists trg_fornecedor_updated on fornecedor;
create trigger trg_fornecedor_updated before update on fornecedor
  for each row execute function set_atualizado_em();

alter table fornecedor enable row level security;
drop policy if exists p_fornecedor_tenant on fornecedor;
create policy p_fornecedor_tenant on fornecedor
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

create table if not exists documento_fornecedor (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  fornecedor_id uuid not null references fornecedor (id),
  tipo          text not null check (tipo in ('NF', 'CND')),
  referencia    text not null, -- identificador/URL do documento enviado
  data_validade date, -- obrigatório para CND; nulo para NF (não expira)
  enviado_em    timestamptz not null default now()
);
create index if not exists idx_documento_fornecedor_tenant on documento_fornecedor (tenant_id, fornecedor_id);

alter table documento_fornecedor enable row level security;
drop policy if exists p_documento_fornecedor_tenant on documento_fornecedor;
create policy p_documento_fornecedor_tenant on documento_fornecedor
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
