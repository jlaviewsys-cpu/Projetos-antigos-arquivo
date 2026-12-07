-- =====================================================================
-- 0041_nx1_colunas_auditoria.sql
--
-- Regra NX-1 R4 — toda tabela de negócio nasce com o bloco de auditoria:
--   id · tenant_id · criado_em · criado_por · atualizado_em ·
--   atualizado_por · excluido_em
--
-- Estado antes desta migration (medido): 63 tabelas tinham tenant_id e
-- criado_em, mas só 2 tinham criado_por, 22 tinham atualizado_em e
-- NENHUMA tinha excluido_em.
--
-- Duas consequências disso, ambas de conformidade de FASE 1 (não são
-- dívida de Fase 2):
--   - "Exclusão sem perda de histórico" (exclusão lógica) era impossível
--     sem excluido_em;
--   - a trilha não dizia QUEM criou/alterou o registro — e auditoria sem
--     ator identificado não vale como controle em edital.
--
-- Aplicado em loop sobre o catálogo: pega toda tabela com tenant_id e
-- adiciona só o que falta (add column if not exists). Idempotente.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

do $$
declare
  t record;
begin
  for t in
    select c.relname as tabela
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'sistema_licitacao'
       and c.relkind = 'r'
       and c.relname not in ('audit_log')   -- log append-only: não se edita nem se exclui
       and exists (
         select 1 from pg_attribute a
          where a.attrelid = c.oid
            and a.attname = 'tenant_id'
            and a.attnum > 0
            and not a.attisdropped
       )
  loop
    execute format('alter table %I add column if not exists criado_em timestamptz not null default now()', t.tabela);
    execute format('alter table %I add column if not exists criado_por uuid references usuario (id)', t.tabela);
    execute format('alter table %I add column if not exists atualizado_em timestamptz not null default now()', t.tabela);
    execute format('alter table %I add column if not exists atualizado_por uuid references usuario (id)', t.tabela);
    execute format('alter table %I add column if not exists excluido_em timestamptz', t.tabela);

    -- Índice parcial: as consultas do dia a dia filtram "não excluídos".
    execute format(
      'create index if not exists %I on %I (tenant_id) where excluido_em is null',
      'idx_' || t.tabela || '_ativos', t.tabela
    );
  end loop;
end $$;

-- `tenant` também ganha o bloco (não tem tenant_id, ficou fora do loop).
alter table tenant add column if not exists atualizado_em timestamptz not null default now();
alter table tenant add column if not exists excluido_em timestamptz;

-- ---------------------------------------------------------------------
-- Trigger genérica de atualizado_em — uma vez, aplicada a todas.
-- Mantém a coluna correta mesmo se algum UPDATE esquecer de setá-la.
-- ---------------------------------------------------------------------
create or replace function tocar_atualizado_em() returns trigger
  language plpgsql
  as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

do $$
declare
  t record;
begin
  for t in
    select c.relname as tabela
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'sistema_licitacao'
       and c.relkind = 'r'
       and c.relname <> 'audit_log'
       and exists (
         select 1 from pg_attribute a
          where a.attrelid = c.oid
            and a.attname = 'atualizado_em'
            and a.attnum > 0
            and not a.attisdropped
       )
  loop
    execute format('drop trigger if exists trg_%s_atualizado_em on %I', t.tabela, t.tabela);
    execute format(
      'create trigger trg_%s_atualizado_em before update on %I for each row execute function tocar_atualizado_em()',
      t.tabela, t.tabela
    );
  end loop;
end $$;

comment on function tocar_atualizado_em() is
  'NX-1 R4: mantém atualizado_em correto em todo UPDATE, sem depender do código da aplicação.';
