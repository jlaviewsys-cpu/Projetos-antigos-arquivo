-- =====================================================================
-- 0001_fundacao.sql — Esqueleto compartilhado do GestaoSaaS (PoC SPPREV)
-- Rode este arquivo PRIMEIRO. Ele é a base que os dois devs constroem em cima.
-- Cobre: multi-tenant, perfis (edital 4.5), trilha de auditoria (R34),
-- RLS ligada por padrão e trigger de updated_at.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

-- Extensões
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Multi-tenant: mesmo com 1 tenant na PoC, o edital é SaaS.
-- Toda tabela de negócio deve ter tenant_id.
-- ---------------------------------------------------------------------
create table if not exists tenant (
  id          uuid primary key default uuid_generate_v4(),
  nome        text not null,
  criado_em   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Perfis de acesso — Tabela do edital, item 4.5:
--   FULL    = acesso integral e configuração
--   LIMITED = operacional / edição restrita
--   VIEWER  = consulta / self-service
-- (cobre R32/R33 quando combinado com as policies RLS por módulo)
-- ---------------------------------------------------------------------
do $$ begin
  create type perfil_acesso as enum ('FULL', 'LIMITED', 'VIEWER');
exception when duplicate_object then null; end $$;

-- Espelha auth.users do Supabase. O id = auth.uid().
create table if not exists profile (
  id          uuid primary key references auth.users (id) on delete cascade,
  tenant_id   uuid not null references tenant (id),
  nome        text not null,
  email       text not null,
  perfil      perfil_acesso not null default 'VIEWER',
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Trilha de auditoria (R34 / requisito não-funcional transversal).
-- Implementada UMA vez, usada por todos os módulos.
-- Registre aqui toda ação relevante: create/update/delete/approve.
-- ---------------------------------------------------------------------
create table if not exists audit_log (
  id          bigint generated always as identity primary key,
  tenant_id   uuid not null references tenant (id),
  ator_id     uuid references profile (id),
  acao        text not null,                 -- ex: 'CREATE', 'UPDATE', 'APPROVE', 'DELETE'
  entidade    text not null,                 -- ex: 'nota_fiscal', 'holerite'
  entidade_id text,                          -- id do registro afetado
  antes       jsonb,                         -- estado anterior (para versionamento R08)
  depois      jsonb,                         -- estado novo
  ocorrido_em timestamptz not null default now()
);
create index if not exists idx_audit_entidade on audit_log (tenant_id, entidade, entidade_id);

-- ---------------------------------------------------------------------
-- Helper: perfil do usuário logado (usado nas policies RLS)
-- ---------------------------------------------------------------------
create or replace function current_profile()
returns profile language sql stable as $$
  select * from profile where id = auth.uid();
$$;

-- ---------------------------------------------------------------------
-- Trigger genérico de updated_at
-- ---------------------------------------------------------------------
create or replace function set_atualizado_em()
returns trigger language plpgsql as $$
begin
  new.atualizado_em = now();
  return new;
end $$;

drop trigger if exists trg_profile_updated on profile;
create trigger trg_profile_updated before update on profile
  for each row execute function set_atualizado_em();

-- ---------------------------------------------------------------------
-- RLS: LIGADA POR PADRÃO em toda tabela de negócio.
-- Convenção: nenhuma tabela nova vai para produção sem policy.
-- ---------------------------------------------------------------------
alter table tenant    enable row level security;
alter table profile   enable row level security;
alter table audit_log enable row level security;

-- Cada usuário só enxerga o próprio tenant
drop policy if exists p_profile_tenant on profile;
create policy p_profile_tenant on profile
  for select using (tenant_id = (select tenant_id from profile where id = auth.uid()));

drop policy if exists p_audit_tenant on audit_log;
create policy p_audit_tenant on audit_log
  for select using (tenant_id = (select tenant_id from profile where id = auth.uid()));

-- =====================================================================
-- CONVENÇÃO PARA OS PRÓXIMOS MÓDULOS (folha, financeiro, compras...):
--   1. Toda tabela: coluna tenant_id uuid not null references tenant(id)
--   2. Colunas de tempo: criado_em / atualizado_em timestamptz
--   3. enable row level security + policy por perfil ANTES do merge
--   4. Toda ação de escrita relevante grava em audit_log
--   5. nomes de tabela/coluna em snake_case, em português
-- =====================================================================
