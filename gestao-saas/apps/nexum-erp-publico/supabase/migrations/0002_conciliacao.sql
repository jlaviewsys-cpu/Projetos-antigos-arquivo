-- =====================================================================
-- 0002_conciliacao.sql — R18: conciliação bancária (importação de OFX)
-- Segue a convenção do 0001: tenant_id + RLS + updated_at + audit via app.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

-- Importação: 1 linha por arquivo OFX processado (rastreio p/ a Comissão)
create table if not exists extrato_importado (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  nome_arquivo  text,
  total_lancamentos int not null,
  soma_creditos numeric(14,2) not null default 0,
  soma_debitos  numeric(14,2) not null default 0,
  importado_por uuid references profile (id),
  criado_em     timestamptz not null default now()
);

-- Lançamentos do extrato com a sugestão do motor e a confirmação do usuário
create table if not exists lancamento_bancario (
  id                   uuid primary key default uuid_generate_v4(),
  tenant_id            uuid not null references tenant (id),
  extrato_id           uuid not null references extrato_importado (id) on delete cascade,
  data                 date not null,
  valor                numeric(14,2) not null,
  descricao            text not null,
  documento            text,
  categoria_sugerida   text not null,
  confianca            numeric(3,2) not null,        -- 0.00..1.00
  regra                text not null,                -- explicabilidade (R18)
  categoria_confirmada text,                          -- null = pendente de revisão
  conciliado           boolean not null default false,
  criado_em            timestamptz not null default now(),
  atualizado_em        timestamptz not null default now()
);
create index if not exists idx_lanc_banc_tenant on lancamento_bancario (tenant_id, extrato_id);

drop trigger if exists trg_lanc_banc_updated on lancamento_bancario;
create trigger trg_lanc_banc_updated before update on lancamento_bancario
  for each row execute function set_atualizado_em();

alter table extrato_importado   enable row level security;
alter table lancamento_bancario enable row level security;

drop policy if exists p_extrato_tenant on extrato_importado;
create policy p_extrato_tenant on extrato_importado
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

drop policy if exists p_lanc_banc_tenant on lancamento_bancario;
create policy p_lanc_banc_tenant on lancamento_bancario
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

-- Lembrete (CONVENTIONS): a API grava em audit_log a cada importação (acao='CREATE',
-- entidade='extrato_importado') e a cada confirmação de categoria (acao='UPDATE').
