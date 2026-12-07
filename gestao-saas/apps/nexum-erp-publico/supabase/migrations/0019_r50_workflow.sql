-- =====================================================================
-- 0019_r50_workflow.sql — R50: motor de workflow/BPM genérico e
-- reutilizável entre módulos (escopo ampliado — ver POC-PLANO.md
-- seção 9, DECISION-011).
--
-- Hoje cada bloqueio de aprovação (R07, R17, R20, R22...) é uma regra
-- própria dentro do seu módulo. Este motor é genérico: uma definição de
-- fluxo (lista ordenada de etapas, com "papel" livre — ex.: "Gestor",
-- "Financeiro", "Diretoria") pode ser instanciada contra QUALQUER
-- entidade de qualquer módulo (entidade_tipo/entidade_id — mesmo padrão
-- de referência genérica já usado em audit_log). Avanço de etapa
-- calculado no código (avaliarAvanco em motor.ts), não em CHECK, para
-- permitir mensagens específicas por decisão.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists workflow_definicao (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  nome          text not null,
  etapas        jsonb not null, -- string[] ordenado, ex.: ["Gestor imediato", "Financeiro", "Diretoria"]
  criado_em     timestamptz not null default now(),
  unique (tenant_id, nome)
);

alter table workflow_definicao enable row level security;
drop policy if exists p_workflow_definicao_tenant on workflow_definicao;
create policy p_workflow_definicao_tenant on workflow_definicao
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

create table if not exists workflow_instancia (
  id              uuid primary key default uuid_generate_v4(),
  tenant_id       uuid not null references tenant (id),
  definicao_id    uuid not null references workflow_definicao (id),
  entidade_tipo   text not null, -- ex.: "solicitacao_compra", "contrato" — referência genérica, qualquer módulo
  entidade_id     text not null,
  etapa_atual     int not null default 0,
  status          text not null default 'EM_ANDAMENTO' check (status in ('EM_ANDAMENTO', 'APROVADO', 'REJEITADO')),
  historico       jsonb not null default '[]'::jsonb, -- HistoricoEtapaWorkflow[]
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);
create index if not exists idx_workflow_instancia_tenant on workflow_instancia (tenant_id, status);

drop trigger if exists trg_workflow_instancia_updated on workflow_instancia;
create trigger trg_workflow_instancia_updated before update on workflow_instancia
  for each row execute function set_atualizado_em();

alter table workflow_instancia enable row level security;
drop policy if exists p_workflow_instancia_tenant on workflow_instancia;
create policy p_workflow_instancia_tenant on workflow_instancia
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
