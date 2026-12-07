-- =====================================================================
-- 0025_r46_disc.sql — R46: avaliação comportamental (perfil DISC)
-- (escopo ampliado, ver POC-PLANO.md seção 9, DECISION-011).
--
-- R10 (já no backlog original) é uma avaliação de desempenho genérica;
-- DISC é um instrumento comportamental específico (forced-choice: cada
-- bloco tem 4 afirmações, uma por letra D/I/S/C — o respondente escolhe
-- a que "mais" e a que "menos" o descreve). Pontuação e perfil primário
-- calculados no código (motor.ts) a partir das respostas reais — nunca
-- hardcoded.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists avaliacao_disc (
  id                uuid primary key default uuid_generate_v4(),
  tenant_id         uuid not null references tenant (id),
  empregado_id      uuid not null references empregado (id),
  respostas         jsonb not null, -- [{blocoIndex, maisLetra, menosLetra}]
  pontuacao_d       int not null,
  pontuacao_i       int not null,
  pontuacao_s       int not null,
  pontuacao_c       int not null,
  perfil_primario   text not null,
  aplicada_em       timestamptz not null default now()
);
create index if not exists idx_avaliacao_disc_tenant on avaliacao_disc (tenant_id, empregado_id);

alter table avaliacao_disc enable row level security;
drop policy if exists p_avaliacao_disc_tenant on avaliacao_disc;
create policy p_avaliacao_disc_tenant on avaliacao_disc
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
