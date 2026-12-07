-- =====================================================================
-- 0017_r43_licitacao.sql — R43: licitação e pregão eletrônico interno
-- (escopo ampliado, pós-pivô — ver POC-PLANO.md seção 9, DECISION-011).
--
-- O órgão RODANDO sua própria licitação: edital com itens, sessão de
-- lances (regra de menor lance vence, avaliada por avaliarLance em
-- motor.ts), encerramento, ata, homologação e adjudicação. Só lances
-- ACEITOS são persistidos (rejeitados não gravam — mesma lógica de
-- "bloqueio" do R17: a explicação volta na resposta, não no banco).
-- Máquina de estados da licitação (aplicada no código, não em CHECK,
-- para permitir mensagens de erro específicas por transição):
-- RASCUNHO → EM_SESSAO → ENCERRADA → HOMOLOGADA → ADJUDICADA
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists licitacao (
  id              uuid primary key default uuid_generate_v4(),
  tenant_id       uuid not null references tenant (id),
  numero          text not null,
  objeto          text not null,
  modalidade      text not null default 'Pregão Eletrônico',
  status          text not null check (status in ('RASCUNHO', 'EM_SESSAO', 'ENCERRADA', 'HOMOLOGADA', 'ADJUDICADA', 'CANCELADA')),
  data_abertura   date not null,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  unique (tenant_id, numero)
);

drop trigger if exists trg_licitacao_updated on licitacao;
create trigger trg_licitacao_updated before update on licitacao
  for each row execute function set_atualizado_em();

alter table licitacao enable row level security;
drop policy if exists p_licitacao_tenant on licitacao;
create policy p_licitacao_tenant on licitacao
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

create table if not exists item_licitacao (
  id              uuid primary key default uuid_generate_v4(),
  tenant_id       uuid not null references tenant (id),
  licitacao_id    uuid not null references licitacao (id),
  descricao       text not null,
  quantidade      numeric(14,4) not null check (quantidade > 0),
  valor_estimado  numeric(14,2) not null check (valor_estimado > 0),
  criado_em       timestamptz not null default now()
);
create index if not exists idx_item_licitacao_tenant on item_licitacao (tenant_id, licitacao_id);

alter table item_licitacao enable row level security;
drop policy if exists p_item_licitacao_tenant on item_licitacao;
create policy p_item_licitacao_tenant on item_licitacao
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

create table if not exists lance (
  id              uuid primary key default uuid_generate_v4(),
  tenant_id       uuid not null references tenant (id),
  item_id         uuid not null references item_licitacao (id),
  fornecedor      text not null,
  valor           numeric(14,2) not null check (valor > 0),
  criado_em       timestamptz not null default now()
);
create index if not exists idx_lance_tenant on lance (tenant_id, item_id, valor);

alter table lance enable row level security;
drop policy if exists p_lance_tenant on lance;
create policy p_lance_tenant on lance
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
