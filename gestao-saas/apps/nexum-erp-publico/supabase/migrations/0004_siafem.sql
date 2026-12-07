-- =====================================================================
-- 0004_siafem.sql — R27: integração SIAFEM/SIGEFE (fluxo simulado)
-- Segue as convenções do 0001/0002/0003: tenant_id + RLS + updated_at + audit via app.
-- O fluxo de envio/retorno é simulado no apps/api (integrations/siafem); aqui guardamos
-- o rastreio da liquidação pra Comissão auditar (protocolo, status, retorno).
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists liquidacao_siafem (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  protocolo     text not null,             -- ex.: "SIAFEM-2026-00001" (id do StatusIntegracao)
  empenho       text not null,             -- ex.: "2026NE000123"
  valor         numeric(14,2) not null,
  favorecido    text not null,
  competencia   text not null,             -- AAAA-MM
  status        text not null check (status in ('enviado','retorno_ok','retorno_erro')),
  mensagem      text,                      -- explicabilidade do retorno (R27)
  enviado_em    timestamptz not null,
  retorno_em    timestamptz,
  criado_por    uuid references profile (id),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (tenant_id, protocolo)
);
create index if not exists idx_liquidacao_siafem_tenant on liquidacao_siafem (tenant_id, protocolo);

drop trigger if exists trg_liquidacao_siafem_updated on liquidacao_siafem;
create trigger trg_liquidacao_siafem_updated before update on liquidacao_siafem
  for each row execute function set_atualizado_em();

alter table liquidacao_siafem enable row level security;

drop policy if exists p_liquidacao_siafem_tenant on liquidacao_siafem;
create policy p_liquidacao_siafem_tenant on liquidacao_siafem
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

-- Lembrete (CONVENTIONS): a API grava em audit_log ao enviar (acao='CREATE') e ao
-- receber o retorno simulado (acao='UPDATE', entidade='liquidacao_siafem').
