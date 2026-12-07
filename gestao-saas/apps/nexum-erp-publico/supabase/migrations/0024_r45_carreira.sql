-- =====================================================================
-- 0024_r45_carreira.sql — R45: carreira e mobilidade interna (escopo
-- ampliado, ver POC-PLANO.md seção 9, DECISION-011).
--
-- Plano de carreira = níveis ordenados (cargo, faixa salarial, tempo
-- mínimo de permanência em meses) — dado arbitrário em JSON, mesmo
-- padrão de "etapas" já usado no motor de workflow (R50). Elegibilidade
-- de progressão calculada no código (avaliarElegibilidadeProgressao em
-- motor.ts) a partir do tempo real decorrido desde que o empregado
-- entrou no nível atual. Mobilidade (troca de setor) não mexe em
-- nível/salário — é só um registro de movimentação.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists plano_carreira (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  cargo         text not null,
  niveis        jsonb not null, -- [{nome, salarioMinimo, salarioMaximo, tempoMinimoMeses}], em ordem
  criado_em     timestamptz not null default now(),
  unique (tenant_id, cargo)
);

alter table plano_carreira enable row level security;
drop policy if exists p_plano_carreira_tenant on plano_carreira;
create policy p_plano_carreira_tenant on plano_carreira
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

create table if not exists posicao_carreira (
  id                uuid primary key default uuid_generate_v4(),
  tenant_id         uuid not null references tenant (id),
  empregado_id      uuid not null references empregado (id),
  plano_id          uuid not null references plano_carreira (id),
  nivel_atual_index int not null default 0,
  data_inicio_nivel date not null,
  setor_atual       text not null,
  atualizado_em     timestamptz not null default now(),
  unique (tenant_id, empregado_id)
);

drop trigger if exists trg_posicao_carreira_updated on posicao_carreira;
create trigger trg_posicao_carreira_updated before update on posicao_carreira
  for each row execute function set_atualizado_em();

alter table posicao_carreira enable row level security;
drop policy if exists p_posicao_carreira_tenant on posicao_carreira;
create policy p_posicao_carreira_tenant on posicao_carreira
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

create table if not exists movimentacao_carreira (
  id                  uuid primary key default uuid_generate_v4(),
  tenant_id           uuid not null references tenant (id),
  empregado_id        uuid not null references empregado (id),
  tipo                text not null check (tipo in ('PROGRESSAO', 'MOBILIDADE')),
  nivel_anterior_index int,
  nivel_novo_index    int,
  setor_anterior      text,
  setor_novo          text,
  motivo              text,
  ocorrido_em         timestamptz not null default now()
);
create index if not exists idx_movimentacao_carreira_tenant on movimentacao_carreira (tenant_id, empregado_id, ocorrido_em desc);

alter table movimentacao_carreira enable row level security;
drop policy if exists p_movimentacao_carreira_tenant on movimentacao_carreira;
create policy p_movimentacao_carreira_tenant on movimentacao_carreira
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
