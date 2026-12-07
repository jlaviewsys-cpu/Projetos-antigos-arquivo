-- =====================================================================
-- 0012_r02_certidao_tempo_servico.sql — R02: contagem de tempo de
-- serviço integrada ao módulo de frequência (ausência, R11).
--
-- certidao_tempo_servico registra cada emissão: dias corridos entre
-- admissão e a data de referência, menos os dias de ausência
-- INJUSTIFICADA registrados no período (tabela `ausencia`, 0011) — essa
-- é a "integração com o módulo de frequência" exigida pelo requisito.
-- Cada emissão é imutável (histórico de certidões já emitidas).
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists certidao_tempo_servico (
  id                uuid primary key default uuid_generate_v4(),
  tenant_id         uuid not null references tenant (id),
  empregado_id      uuid not null references empregado (id),
  data_admissao     date not null,
  data_referencia   date not null check (data_referencia >= data_admissao),
  dias_corridos     int not null check (dias_corridos >= 0),
  dias_descontados  int not null check (dias_descontados >= 0),
  dias_liquidos     int not null check (dias_liquidos >= 0),
  tempo_formatado   text not null,
  criado_em         timestamptz not null default now()
);
create index if not exists idx_certidao_tempo_servico_tenant
  on certidao_tempo_servico (tenant_id, empregado_id, criado_em desc);

alter table certidao_tempo_servico enable row level security;

drop policy if exists p_certidao_tempo_servico_tenant on certidao_tempo_servico;
create policy p_certidao_tempo_servico_tenant on certidao_tempo_servico
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
