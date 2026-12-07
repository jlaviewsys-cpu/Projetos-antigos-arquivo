-- =====================================================================
-- 0020_r51_integracoes.sql — R51: motor de integrações plugável
-- (arquitetura de conector) — escopo ampliado, ver POC-PLANO.md seção 9,
-- DECISION-011.
--
-- Hoje cada sistema externo (eSocial, SIAFEM, banco) é um adapter
-- hard-coded dentro de integrations/. Este motor é genérico: um
-- "conector" é cadastrado com dado arbitrário (nome, tipo, configuração
-- em JSON) e passa a ser executável através da MESMA rota/tela,
-- independente do tipo — novo tipo de conector não exige nova tela nem
-- nova tabela, só uma nova estratégia de execução no código
-- (dispatchExecucao em persistencia.ts).
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists conector_definicao (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  nome          text not null,
  tipo          text not null check (tipo in ('HTTP_WEBHOOK', 'SIMULADO')),
  configuracao  jsonb not null, -- formato depende do tipo — validado por validarConfiguracao em motor.ts
  criado_em     timestamptz not null default now(),
  unique (tenant_id, nome)
);

alter table conector_definicao enable row level security;
drop policy if exists p_conector_definicao_tenant on conector_definicao;
create policy p_conector_definicao_tenant on conector_definicao
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

create table if not exists conector_execucao (
  id                uuid primary key default uuid_generate_v4(),
  tenant_id         uuid not null references tenant (id),
  conector_id       uuid not null references conector_definicao (id),
  payload_enviado   jsonb not null,
  status            text not null check (status in ('SUCESSO', 'FALHA')),
  resposta          text not null,
  executado_em      timestamptz not null default now()
);
create index if not exists idx_conector_execucao_tenant on conector_execucao (tenant_id, conector_id, executado_em desc);

alter table conector_execucao enable row level security;
drop policy if exists p_conector_execucao_tenant on conector_execucao;
create policy p_conector_execucao_tenant on conector_execucao
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
