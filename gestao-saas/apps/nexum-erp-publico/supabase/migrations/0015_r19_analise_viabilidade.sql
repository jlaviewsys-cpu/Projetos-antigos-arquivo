-- =====================================================================
-- 0015_r19_analise_viabilidade.sql — R19: viabilidade econômica de
-- investimento (VPL/TIR/Payback simples e descontado).
--
-- Cada análise é imutável (histórico): as premissas (investimento
-- inicial, fluxos de caixa projetados, taxa mínima de atratividade) e o
-- resultado (VPL/TIR/Payback) ficam gravados juntos — nada é
-- recalculado a partir de dado hardcoded, tudo vem do que a Comissão
-- informar na hora (cláusula 5.5). fluxos_caixa é um array de valores
-- por período (jsonb, tamanho variável — não há período fixo).
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists analise_viabilidade (
  id                        uuid primary key default uuid_generate_v4(),
  tenant_id                 uuid not null references tenant (id),
  nome                      text not null,
  investimento_inicial      numeric(14,2) not null check (investimento_inicial > 0),
  taxa_minima_atratividade  numeric(8,6) not null,
  fluxos_caixa              jsonb not null,
  vpl                       numeric(14,2) not null,
  tir                       numeric(8,6),
  payback_simples           numeric(8,4),
  payback_descontado        numeric(8,4),
  viavel                    boolean not null,
  explicacao                text not null,
  criado_em                 timestamptz not null default now()
);
create index if not exists idx_analise_viabilidade_tenant on analise_viabilidade (tenant_id, criado_em desc);

alter table analise_viabilidade enable row level security;

drop policy if exists p_analise_viabilidade_tenant on analise_viabilidade;
create policy p_analise_viabilidade_tenant on analise_viabilidade
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
