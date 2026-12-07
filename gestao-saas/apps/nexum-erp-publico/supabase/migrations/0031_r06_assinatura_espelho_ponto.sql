-- =====================================================================
-- 0031_r06_assinatura_espelho_ponto.sql — R06: assinatura eletrônica do
-- espelho de ponto pelo empregado e pela chefia. Assinatura simples
-- (nome + carimbo de data/hora + registro em audit_log), não é
-- certificado ICP-Brasil — o edital pede "assinatura eletrônica do
-- sistema", não assinatura digital qualificada.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists assinatura_espelho_ponto (
  id              uuid primary key default uuid_generate_v4(),
  tenant_id       uuid not null references tenant (id),
  empregado_id    uuid not null references empregado (id),
  competencia     text not null, -- "AAAA-MM"
  papel           text not null check (papel in ('EMPREGADO', 'CHEFIA')),
  nome_assinante  text not null,
  assinado_em     timestamptz not null default now(),
  unique (tenant_id, empregado_id, competencia, papel)
);
create index if not exists idx_assinatura_espelho_tenant on assinatura_espelho_ponto (tenant_id, empregado_id, competencia);

alter table assinatura_espelho_ponto enable row level security;
drop policy if exists p_assinatura_espelho_tenant on assinatura_espelho_ponto;
create policy p_assinatura_espelho_tenant on assinatura_espelho_ponto
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
