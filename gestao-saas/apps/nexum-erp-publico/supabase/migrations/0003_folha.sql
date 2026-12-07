-- =====================================================================
-- 0003_folha.sql — R01/R05: folha de pagamento (empregado, regras CCT, holerite)
-- Segue as convenções do 0001/0002: tenant_id + RLS + updated_at + audit via app.
-- O cálculo vive no apps/api (motor determinístico); aqui guardamos entrada e resultado.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

-- Empregado (dados que alimentam o cálculo)
create table if not exists empregado (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  matricula     text not null,
  nome          text not null,
  salario_base  numeric(14,2) not null check (salario_base > 0),
  regime        text not null check (regime in ('CLT','ESTATUTARIO')),
  dependentes   int not null default 0 check (dependentes >= 0),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (tenant_id, matricula)
);

-- Conjunto de regras de CCT/ACT aplicado numa competência (R01 — parametrização)
create table if not exists regra_folha (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  nome          text not null,             -- ex.: "CCT 2026 - categoria X"
  vigencia_ini  date,
  parametros    jsonb not null,            -- RegrasFolha serializada (percentuais, tabelas, adicionais)
  criado_em     timestamptz not null default now()
);

-- Holerite calculado (resultado + rastreio para a Comissão)
create table if not exists holerite (
  id                uuid primary key default uuid_generate_v4(),
  tenant_id         uuid not null references tenant (id),
  empregado_id      uuid references empregado (id),
  competencia       text not null,          -- AAAA-MM
  total_proventos   numeric(14,2) not null,
  total_descontos   numeric(14,2) not null,
  liquido           numeric(14,2) not null,
  base_inss         numeric(14,2) not null,
  base_irrf         numeric(14,2) not null,
  base_fgts         numeric(14,2) not null,
  fgts_depositado   numeric(14,2) not null,
  inconsistencias_ponto jsonb not null default '[]',  -- erros do ponto tratados (R05)
  calculado_por     uuid references profile (id),
  criado_em         timestamptz not null default now()
);

-- Verbas do holerite (1 linha por provento/desconto, com a explicação — R01/R05)
create table if not exists verba_holerite (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  holerite_id   uuid not null references holerite (id) on delete cascade,
  codigo        text not null,
  descricao     text not null,
  tipo          text not null check (tipo in ('PROVENTO','DESCONTO','BASE','INFORMATIVA')),
  referencia    text,
  valor         numeric(14,2) not null,
  regra         text not null              -- explicabilidade (obrigatória na PoC)
);
create index if not exists idx_verba_holerite on verba_holerite (tenant_id, holerite_id);

drop trigger if exists trg_empregado_updated on empregado;
create trigger trg_empregado_updated before update on empregado
  for each row execute function set_atualizado_em();

-- RLS ligada + policy por tenant em todas as tabelas
alter table empregado       enable row level security;
alter table regra_folha     enable row level security;
alter table holerite        enable row level security;
alter table verba_holerite  enable row level security;

drop policy if exists p_empregado_tenant on empregado;
create policy p_empregado_tenant on empregado
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

drop policy if exists p_regra_folha_tenant on regra_folha;
create policy p_regra_folha_tenant on regra_folha
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

drop policy if exists p_holerite_tenant on holerite;
create policy p_holerite_tenant on holerite
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

drop policy if exists p_verba_holerite_tenant on verba_holerite;
create policy p_verba_holerite_tenant on verba_holerite
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

-- Lembrete (CONVENTIONS): a API grava em audit_log a cada cálculo de holerite
-- (acao='CREATE', entidade='holerite', depois=jsonb do holerite).
