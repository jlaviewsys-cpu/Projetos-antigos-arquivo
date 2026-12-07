-- =====================================================================
-- 0040_nx1_usuario_e_policies_portaveis.sql
--
-- Regras NX-1 R5 e R6 — desamarra o banco do Supabase Auth.
--
-- ANTES: profile.id referenciava auth.users(id), e TODA policy usava
--        auth.uid() — função que só existe dentro do Supabase. Na Fase 2
--        (Postgres em nuvem nacional / no órgão) nada disso existe, e o
--        banco simplesmente não sobe.
--
-- DEPOIS: tabela `usuario` própria, com `provedor_id` guardando o id do
--         provedor externo (Supabase Auth hoje, Keycloak na Fase 2), e
--         policies lendo o tenant da sessão via current_setting, que é
--         Postgres puro e funciona em qualquer lugar.
--
-- A API passa a abrir cada transação com:
--     SET LOCAL app.tenant_id  = '<uuid>';
--     SET LOCAL app.usuario_id = '<uuid>';
--     SET LOCAL app.ip         = '<ip>';
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

-- ---------------------------------------------------------------------
-- 1. Helpers de sessão — Postgres puro, sem dependência de fornecedor.
--    `true` no segundo argumento faz retornar NULL em vez de erro quando
--    a variável não foi definida (ex.: conexão administrativa/migration).
-- ---------------------------------------------------------------------
create or replace function app_tenant_id() returns uuid
  language sql stable
  as $$ select nullif(current_setting('app.tenant_id', true), '')::uuid $$;

create or replace function app_usuario_id() returns uuid
  language sql stable
  as $$ select nullif(current_setting('app.usuario_id', true), '')::uuid $$;

comment on function app_tenant_id() is
  'NX-1 R6: tenant da sessão atual, definido por SET LOCAL app.tenant_id. Substitui auth.uid().';
comment on function app_usuario_id() is
  'NX-1 R10: usuário da sessão atual, definido por SET LOCAL app.usuario_id. Usado no audit_log.';

-- ---------------------------------------------------------------------
-- 2. Tabela `usuario` — substitui `profile`, sem referência a auth.users.
--    `provedor_id` guarda o id no provedor de identidade externo; na
--    Fase 2 basta repopular essa coluna com o id do Keycloak (R5).
-- ---------------------------------------------------------------------
create table if not exists usuario (
  id             uuid primary key default uuid_generate_v4(),
  tenant_id      uuid not null references tenant (id),
  provedor_id    text unique,          -- id no IdP externo (Supabase Auth hoje, Keycloak depois)
  nome           text not null,
  email          text not null,
  perfil         perfil_acesso not null default 'VIEWER',
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  excluido_em    timestamptz           -- exclusão lógica (R4) — nunca DELETE
);
create index if not exists idx_usuario_tenant on usuario (tenant_id);
create index if not exists idx_usuario_provedor on usuario (provedor_id);

comment on column usuario.provedor_id is
  'NX-1 R5: id do usuário no provedor de identidade externo. Único ponto a repopular na Fase 2.';

-- ---------------------------------------------------------------------
-- 3. Migra os dados de `profile` (se a tabela ainda existir) preservando
--    o id — assim nenhuma FK existente quebra — e guardando o antigo
--    auth.users id em provedor_id.
-- ---------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.tables
     where table_schema = 'sistema_licitacao' and table_name = 'profile'
  ) then
    insert into usuario (id, tenant_id, provedor_id, nome, email, perfil, ativo, criado_em, atualizado_em)
    select p.id, p.tenant_id, p.id::text, p.nome, p.email, p.perfil, p.ativo, p.criado_em, p.atualizado_em
      from profile p
     on conflict (id) do nothing;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 4. Repoint de TODA FK que aponte para profile -> usuario.
--    Em loop sobre o catálogo (e não uma a uma) para não escapar nenhuma:
--    audit_log.ator_id, extrato_importado.importado_por,
--    holerite.calculado_por, liquidacao_siafem.criado_por,
--    evento_esocial.criado_por — e qualquer outra que venha a existir.
-- ---------------------------------------------------------------------
do $$
declare
  fk record;
begin
  for fk in
    select con.conname, cl.relname as tabela, att.attname as coluna
      from pg_constraint con
      join pg_class cl  on cl.oid  = con.conrelid
      join pg_class ref on ref.oid = con.confrelid
      join pg_attribute att on att.attrelid = con.conrelid and att.attnum = con.conkey[1]
     where con.contype = 'f'
       and ref.relname = 'profile'
  loop
    execute format('alter table %I drop constraint %I', fk.tabela, fk.conname);
    execute format(
      'alter table %I add constraint %I foreign key (%I) references usuario (id)',
      fk.tabela, fk.conname, fk.coluna
    );
  end loop;
end $$;

-- `current_profile()` retorna o TIPO profile e usa auth.uid() — acoplamento
-- duplo ao Supabase. Some junto com a tabela; quem precisa do usuário da
-- sessão usa app_usuario_id().
drop function if exists current_profile();

-- ---------------------------------------------------------------------
-- 5. Reescreve TODAS as policies para app_tenant_id().
--    Feito em loop sobre o catálogo (e não em 61 blocos manuais) porque:
--      - pega toda tabela que tenha tenant_id, sem esquecer nenhuma;
--      - é idempotente: rodar de novo só reafirma o estado correto.
-- ---------------------------------------------------------------------
do $$
declare
  t record;
  pol record;
begin
  for t in
    select c.relname as tabela
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'sistema_licitacao'
       and c.relkind = 'r'
       and exists (
         select 1 from pg_attribute a
          where a.attrelid = c.oid
            and a.attname = 'tenant_id'
            and a.attnum > 0
            and not a.attisdropped
       )
  loop
    execute format('alter table %I enable row level security', t.tabela);

    for pol in
      select polname from pg_policy
       where polrelid = format('sistema_licitacao.%I', t.tabela)::regclass
    loop
      execute format('drop policy if exists %I on %I', pol.polname, t.tabela);
    end loop;

    execute format(
      'create policy %I on %I for all using (tenant_id = app_tenant_id())',
      'p_' || t.tabela || '_tenant', t.tabela
    );
  end loop;
end $$;

-- `tenant` é a exceção: não tem coluna tenant_id, ela própria É o tenant.
alter table tenant enable row level security;
drop policy if exists p_tenant_tenant on tenant;
drop policy if exists p_tenant_self on tenant;
create policy p_tenant_self on tenant for all using (id = app_tenant_id());

-- ---------------------------------------------------------------------
-- 6. Remove `profile` — o último ponto de amarração com auth.users.
-- ---------------------------------------------------------------------
drop table if exists profile;
