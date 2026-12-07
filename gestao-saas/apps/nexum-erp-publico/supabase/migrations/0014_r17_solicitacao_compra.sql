-- =====================================================================
-- 0014_r17_solicitacao_compra.sql — R17: bloqueio/reserva orçamentária +
-- workflow de aprovação.
--
-- solicitacao_compra registra cada pedido de compra contra um centro de
-- custo. O saldo disponível (orçado − realizado − reservado) é calculado
-- em memória por verificarSaldoOrcamentario (motor.ts) no momento da
-- solicitação — nunca pré-computado. Se o valor pedido exceder o saldo,
-- a solicitação nasce BLOQUEADA (nada é reservado); senão nasce PENDENTE
-- e passa a contar como "reservado" até ser APROVADA ou REJEITADA — essa
-- é a "reserva orçamentária" do requisito. Cada mudança de status é uma
-- linha do workflow (evidência exigida: "log do workflow").
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists solicitacao_compra (
  id                           uuid primary key default uuid_generate_v4(),
  tenant_id                    uuid not null references tenant (id),
  centro_custo_id              uuid not null references centro_custo (id),
  exercicio                    int not null check (exercicio between 2000 and 2100),
  valor                        numeric(14,2) not null check (valor > 0),
  descricao                    text not null,
  status                       text not null check (status in ('BLOQUEADA', 'PENDENTE', 'APROVADA', 'REJEITADA')),
  motivo                       text not null,
  saldo_disponivel_no_momento  numeric(14,2) not null,
  criado_em                    timestamptz not null default now(),
  decidido_em                  timestamptz
);
create index if not exists idx_solicitacao_compra_tenant
  on solicitacao_compra (tenant_id, centro_custo_id, exercicio, criado_em desc);

alter table solicitacao_compra enable row level security;

drop policy if exists p_solicitacao_compra_tenant on solicitacao_compra;
create policy p_solicitacao_compra_tenant on solicitacao_compra
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
