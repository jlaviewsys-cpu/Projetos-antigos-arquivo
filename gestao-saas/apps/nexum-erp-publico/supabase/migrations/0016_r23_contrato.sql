-- =====================================================================
-- 0016_r23_contrato.sql — R23: contrato com reajuste por índice (ex.:
-- IPC-FIPE) e alerta de vencimento.
--
-- contrato guarda o valor atual (após reajustes); reajuste_contrato é o
-- histórico imutável de cada reajuste aplicado (percentual do índice
-- informado na hora pela Comissão, nunca hardcoded — cláusula 5.5). Os
-- marcos contratuais (assinatura/reajustes/alerta/vencimento) e o
-- cálculo de dias-para-vencer são montados em memória por
-- montarMarcosContratuais (motor.ts) a partir dessas duas tabelas —
-- nada disso fica pré-computado no banco.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists contrato (
  id                uuid primary key default uuid_generate_v4(),
  tenant_id         uuid not null references tenant (id),
  numero            text not null,
  fornecedor        text not null,
  objeto            text not null,
  valor_original    numeric(14,2) not null check (valor_original > 0),
  valor_atual       numeric(14,2) not null check (valor_atual > 0),
  data_inicio       date not null,
  data_vencimento   date not null check (data_vencimento > data_inicio),
  indice_reajuste   text not null,
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now(),
  unique (tenant_id, numero)
);

drop trigger if exists trg_contrato_updated on contrato;
create trigger trg_contrato_updated before update on contrato
  for each row execute function set_atualizado_em();

alter table contrato enable row level security;
drop policy if exists p_contrato_tenant on contrato;
create policy p_contrato_tenant on contrato
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

create table if not exists reajuste_contrato (
  id                  uuid primary key default uuid_generate_v4(),
  tenant_id           uuid not null references tenant (id),
  contrato_id         uuid not null references contrato (id),
  percentual_indice   numeric(8,6) not null,
  valor_anterior      numeric(14,2) not null,
  valor_novo          numeric(14,2) not null,
  data_aplicacao      date not null,
  criado_em           timestamptz not null default now()
);
create index if not exists idx_reajuste_contrato_tenant on reajuste_contrato (tenant_id, contrato_id, data_aplicacao);

alter table reajuste_contrato enable row level security;
drop policy if exists p_reajuste_contrato_tenant on reajuste_contrato;
create policy p_reajuste_contrato_tenant on reajuste_contrato
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
