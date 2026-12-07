-- =====================================================================
-- 0026_r47_beneficios.sql — R47: tipos específicos de benefício
-- (auxílio creche, assistência médica, gestão de estagiários, SST) —
-- escopo ampliado, ver POC-PLANO.md seção 9, DECISION-011.
--
-- Uma só tabela, tipo discriminado (AUXILIO_CRECHE, ASSISTENCIA_MEDICA,
-- ESTAGIO, SST) — cada tipo exige campos diferentes, validados no código
-- (validarBeneficio em motor.ts), não em CHECK, para permitir mensagens
-- específicas. Status (ativo/encerrado/ainda não iniciado) calculado ao
-- vivo a partir de data_inicio/data_fim vs hoje — nunca persistido.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists beneficio_especifico (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  empregado_id  uuid not null references empregado (id),
  tipo          text not null check (tipo in ('AUXILIO_CRECHE', 'ASSISTENCIA_MEDICA', 'ESTAGIO', 'SST')),
  data_inicio   date not null,
  data_fim      date,
  valor_mensal  numeric(14,2),
  detalhes      jsonb not null default '{}'::jsonb,
  criado_em     timestamptz not null default now()
);
create index if not exists idx_beneficio_especifico_tenant on beneficio_especifico (tenant_id, empregado_id, tipo);

alter table beneficio_especifico enable row level security;
drop policy if exists p_beneficio_especifico_tenant on beneficio_especifico;
create policy p_beneficio_especifico_tenant on beneficio_especifico
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
