-- =====================================================================
-- 0013_r16_orcamento.sql — R16: cenário orçamentário (budget) e rolling
-- forecast com novos índices.
--
-- Domínio novo (Gestão Financeira): centro_custo agrupa o orçamento;
-- orcamento_anual guarda o valor orçado do exercício, distribuído em
-- 12 meses iguais (base uniforme — a sazonalização fica para uma
-- versão futura, é parametrizável no motor, não no banco);
-- lancamento_realizado registra a execução (gasto real) mês a mês.
-- O relatório comparativo (Orçado × Realizado × Previsto) é calculado
-- em memória por calcularRelatorioOrcamentario (motor.ts) — nada disso
-- fica pré-computado no banco, sempre recalculado com o índice que a
-- Comissão informar na hora (cláusula 5.5).
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists centro_custo (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  codigo        text not null,
  nome          text not null,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (tenant_id, codigo)
);

drop trigger if exists trg_centro_custo_updated on centro_custo;
create trigger trg_centro_custo_updated before update on centro_custo
  for each row execute function set_atualizado_em();

alter table centro_custo enable row level security;
drop policy if exists p_centro_custo_tenant on centro_custo;
create policy p_centro_custo_tenant on centro_custo
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

create table if not exists orcamento_anual (
  id                  uuid primary key default uuid_generate_v4(),
  tenant_id           uuid not null references tenant (id),
  centro_custo_id     uuid not null references centro_custo (id),
  exercicio           int not null check (exercicio between 2000 and 2100),
  valor_orcado_anual  numeric(14,2) not null check (valor_orcado_anual > 0),
  criado_em           timestamptz not null default now(),
  unique (tenant_id, centro_custo_id, exercicio)
);
create index if not exists idx_orcamento_anual_tenant on orcamento_anual (tenant_id, centro_custo_id, exercicio);

alter table orcamento_anual enable row level security;
drop policy if exists p_orcamento_anual_tenant on orcamento_anual;
create policy p_orcamento_anual_tenant on orcamento_anual
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

create table if not exists lancamento_realizado (
  id              uuid primary key default uuid_generate_v4(),
  tenant_id       uuid not null references tenant (id),
  centro_custo_id uuid not null references centro_custo (id),
  competencia     text not null check (competencia ~ '^\d{4}-\d{2}$'),
  valor           numeric(14,2) not null check (valor > 0),
  descricao       text not null,
  criado_em       timestamptz not null default now()
);
create index if not exists idx_lancamento_realizado_tenant
  on lancamento_realizado (tenant_id, centro_custo_id, competencia);

alter table lancamento_realizado enable row level security;
drop policy if exists p_lancamento_realizado_tenant on lancamento_realizado;
create policy p_lancamento_realizado_tenant on lancamento_realizado
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
