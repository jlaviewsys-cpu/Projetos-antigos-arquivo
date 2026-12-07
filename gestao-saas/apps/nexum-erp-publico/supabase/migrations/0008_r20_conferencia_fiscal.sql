-- =====================================================================
-- 0008_r20_conferencia_fiscal.sql — R20: triplo check (3-way matching)
-- entre pedido (empenho), nota fiscal e recebimento, com bloqueio de
-- divergência.
--
-- Estende as tabelas do R22 (empenho, nota_fiscal) com uma dimensão de
-- quantidade que não existia (só valor), e adiciona a tabela recebimento
-- — o "3º lado" do match, confirmando o que de fato chegou. O bloqueio em
-- si é feito na API (rota /liquidar), não nesta migração: aditivo, sem
-- alterar a função liquidar_nota_fiscal já validada.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

-- ---------------------------------------------------------------------
-- Quantidade nas duas pontas já existentes do match (pedido = empenho,
-- nota = nota_fiscal). Default 1 faz o backfill seguro das linhas do R22
-- já gravadas nesta sessão (só tinham valor, nunca quantidade).
-- ---------------------------------------------------------------------
alter table empenho
  add column if not exists quantidade numeric(14,3) not null default 1 check (quantidade > 0);

alter table nota_fiscal
  add column if not exists quantidade numeric(14,3) not null default 1 check (quantidade > 0);

-- ---------------------------------------------------------------------
-- Recebimento: confirmação do que chegou de fato (3º lado do match).
-- unique(nota_fiscal_id) — só uma conferência por NF, mesmo espírito do
-- `liquidada` boolean de disparo único em nota_fiscal. Imutável após
-- criada (sem atualizado_em/trigger — como liquidacao).
-- ---------------------------------------------------------------------
create table if not exists recebimento (
  id                  uuid primary key default uuid_generate_v4(),
  tenant_id           uuid not null references tenant (id),
  nota_fiscal_id      uuid not null references nota_fiscal (id),
  quantidade_recebida numeric(14,3) not null check (quantidade_recebida > 0),
  valor_recebido      numeric(14,2) not null check (valor_recebido > 0),
  divergente          boolean not null,
  detalhe             text not null,
  criado_em           timestamptz not null default now(),
  unique (nota_fiscal_id)
);
create index if not exists idx_recebimento_tenant on recebimento (tenant_id, nota_fiscal_id);

alter table recebimento enable row level security;

drop policy if exists p_recebimento_tenant on recebimento;
create policy p_recebimento_tenant on recebimento
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
