-- =====================================================================
-- 0018_r48_autoatendimento.sql — R48: portal de autoatendimento
-- (self-service) do colaborador/gestor (escopo ampliado — ver
-- POC-PLANO.md seção 9, DECISION-011).
--
-- Colaborador registra uma solicitação (férias, declaração de vínculo,
-- alteração de dados cadastrais, outro); um gestor decide (aprova ou
-- rejeita). Segregação de funções aplicada no código (avaliarDecisao em
-- motor.ts): o solicitante nunca pode decidir a própria solicitação —
-- mesmo padrão de "regra de negócio fora do CHECK" já usado em R17/R43.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists solicitacao_autoatendimento (
  id                    uuid primary key default uuid_generate_v4(),
  tenant_id             uuid not null references tenant (id),
  empregado_id          uuid not null references empregado (id),
  tipo                  text not null check (tipo in ('FERIAS', 'DECLARACAO_VINCULO', 'ALTERACAO_DADOS', 'OUTRO')),
  descricao             text not null,
  status                text not null default 'PENDENTE' check (status in ('PENDENTE', 'APROVADA', 'REJEITADA')),
  decisor_id            uuid references empregado (id),
  justificativa_decisao text,
  criado_em             timestamptz not null default now(),
  decidido_em           timestamptz
);
create index if not exists idx_solicitacao_autoatendimento_tenant on solicitacao_autoatendimento (tenant_id, status);

alter table solicitacao_autoatendimento enable row level security;
drop policy if exists p_solicitacao_autoatendimento_tenant on solicitacao_autoatendimento;
create policy p_solicitacao_autoatendimento_tenant on solicitacao_autoatendimento
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
