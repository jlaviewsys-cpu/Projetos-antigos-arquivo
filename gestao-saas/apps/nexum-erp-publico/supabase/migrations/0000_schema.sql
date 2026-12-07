-- =====================================================================
-- 0000_schema.sql — cria o schema dedicado deste sistema.
--
-- Decisão de infraestrutura (CLAUDE.md, "Decisão de Infraestrutura —
-- 2026-07-18"): o portfólio inteiro de demos roda num único projeto
-- Supabase (free tier), isolado por schema — um schema por sistema.
-- Este sistema (GestaoSaaS / PoC SPPREV) ocupa `sistema_licitacao`.
-- Nenhuma tabela, função ou policy de negócio deste sistema vai para
-- `public` — isso é o que permite vender um sistema isolado depois
-- (pg_dump --schema=sistema_licitacao) sem levar os outros demos junto.
-- =====================================================================
create schema if not exists sistema_licitacao;

grant usage on schema sistema_licitacao to postgres, anon, authenticated, service_role;
alter default privileges in schema sistema_licitacao
  grant all on tables to postgres, service_role;
alter default privileges in schema sistema_licitacao
  grant all on sequences to postgres, service_role;
alter default privileges in schema sistema_licitacao
  grant all on functions to postgres, service_role;

-- Todas as migrações seguintes deste sistema rodam com este search_path:
-- schema do sistema primeiro, depois `public`/`extensions` (onde o
-- Supabase instala uuid-ossp/pgcrypto por padrão).
set search_path = sistema_licitacao, public, extensions;

-- NOTA MANUAL (não dá pra fazer via SQL): no Supabase Studio, em
-- Project Settings > API > Exposed schemas, adicionar `sistema_licitacao`
-- à lista — senão o PostgREST não expõe as tabelas para supabase-js.

-- =====================================================================
-- COMPATIBILIDADE DE AUTH — andaime de migração (NX-1 R1/R5/R6)
--
-- As migrations 0001–0039 foram escritas dentro do Supabase e citam
-- `auth.users` e `auth.uid()`. Num PostgreSQL limpo — que é exatamente o
-- cenário da FASE 2 (nuvem nacional ou servidor do órgão) — a 0001
-- falharia na primeira linha e o banco NÃO poderia ser reconstruído a
-- partir do histórico. Isso violaria a R1 na prática: de nada adianta o
-- histórico estar versionado se ele não roda.
--
-- Os stubs abaixo são criados SOMENTE se não existirem. No Supabase eles
-- já existem e este bloco é inócuo. Num Postgres limpo, dão o mínimo
-- para o histórico rodar até a 0040 — que remove a dependência de vez.
--
-- Isto é ANDAIME DE MIGRAÇÃO, não infraestrutura de autenticação. A
-- partir da 0040, nada no sistema usa auth.uid(): quem precisa do
-- usuário/tenant da sessão usa app_usuario_id() / app_tenant_id().
-- =====================================================================
create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key
);

-- Sem "create or replace": no Supabase isso sobrescreveria a função real
-- do Auth, o que seria um estrago silencioso.
do $$
begin
  if not exists (
    select 1
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'auth'
       and p.proname = 'uid'
  ) then
    execute $f$
      create function auth.uid() returns uuid
        language sql stable
        as 'select nullif(current_setting(''app.usuario_id'', true), '''')::uuid'
    $f$;
  end if;
end $$;
