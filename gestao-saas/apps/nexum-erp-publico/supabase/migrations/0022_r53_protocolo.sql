-- =====================================================================
-- 0022_r53_protocolo.sql — R53: protocolo e tramitação de processos
-- (escopo ampliado, ver POC-PLANO.md seção 9, DECISION-011).
--
-- Autuação (numeração AAAA/NNNNNN, sequencial por ano — calculada em
-- tempo real a partir da contagem de processos já autuados no ano,
-- nunca hardcoded), tramitação entre setores (linha do tempo, mesmo
-- padrão de "cada linha é um passo" já usado em R17/R43), controle de
-- prazo (calculado no código, motor.ts) e busca por número/assunto/
-- interessado.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists processo (
  id                uuid primary key default uuid_generate_v4(),
  tenant_id         uuid not null references tenant (id),
  numero_protocolo  text not null,
  assunto           text not null,
  interessado       text not null,
  setor_atual       text not null,
  data_autuacao     date not null,
  prazo_dias        int not null check (prazo_dias > 0),
  status            text not null default 'ABERTO' check (status in ('ABERTO', 'EM_TRAMITACAO', 'CONCLUIDO', 'ARQUIVADO')),
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now(),
  unique (tenant_id, numero_protocolo)
);
create index if not exists idx_processo_tenant on processo (tenant_id, status);

drop trigger if exists trg_processo_updated on processo;
create trigger trg_processo_updated before update on processo
  for each row execute function set_atualizado_em();

alter table processo enable row level security;
drop policy if exists p_processo_tenant on processo;
create policy p_processo_tenant on processo
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

create table if not exists tramitacao_processo (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  processo_id   uuid not null references processo (id),
  setor_origem  text not null,
  setor_destino text not null,
  observacao    text,
  tramitado_em  timestamptz not null default now()
);
create index if not exists idx_tramitacao_processo_tenant on tramitacao_processo (tenant_id, processo_id, tramitado_em desc);

alter table tramitacao_processo enable row level security;
drop policy if exists p_tramitacao_processo_tenant on tramitacao_processo;
create policy p_tramitacao_processo_tenant on tramitacao_processo
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
