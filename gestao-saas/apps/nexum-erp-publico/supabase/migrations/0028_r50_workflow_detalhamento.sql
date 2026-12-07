-- =====================================================================
-- 0028_r50_workflow_detalhamento.sql — melhoria no R50 (motor de
-- workflow), pedida pelo Nilton ao testar:
-- - Cada etapa da definição passa a ter um "aprovador" nomeado (não só
--   um nome de etapa), para o painel saber quem está com a pendência.
-- - A instância ganha "detalhes" (jsonb) — campos específicos conforme
--   o tipo de entidade (valor/justificativa em compra, valor/data em
--   contrato, data em férias, descrição livre em outro).
-- Migra as definições já cadastradas (etapas como string[]) para o
-- novo formato {nome, aprovador} — sem isso, o app quebraria ao ler
-- os dados de teste já criados.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

alter table workflow_instancia add column if not exists detalhes jsonb not null default '{}'::jsonb;

update workflow_definicao
set etapas = (
  select jsonb_agg(jsonb_build_object('nome', elem, 'aprovador', ''))
  from jsonb_array_elements_text(etapas) as elem
)
where jsonb_typeof(etapas) = 'array'
  and jsonb_array_length(etapas) > 0
  and jsonb_typeof(etapas -> 0) = 'string';
