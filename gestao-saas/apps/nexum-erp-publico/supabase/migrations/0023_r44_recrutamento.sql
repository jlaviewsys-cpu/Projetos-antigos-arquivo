-- =====================================================================
-- 0023_r44_recrutamento.sql — R44: recrutamento e seleção (escopo
-- ampliado, ver POC-PLANO.md seção 9, DECISION-011).
--
-- Fluxo vaga → inscrição → triagem → seleção → admissão. Máquina de
-- estados da candidatura aplicada no código (avaliarTransicaoCandidatura
-- em motor.ts), não em CHECK, para permitir mensagens específicas por
-- transição — mesmo padrão do R43 (licitação).
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists vaga (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  titulo        text not null,
  descricao     text not null,
  numero_vagas  int not null check (numero_vagas > 0),
  status        text not null default 'ABERTA' check (status in ('ABERTA', 'ENCERRADA')),
  criado_em     timestamptz not null default now()
);

alter table vaga enable row level security;
drop policy if exists p_vaga_tenant on vaga;
create policy p_vaga_tenant on vaga
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

create table if not exists candidatura (
  id              uuid primary key default uuid_generate_v4(),
  tenant_id       uuid not null references tenant (id),
  vaga_id         uuid not null references vaga (id),
  nome_candidato  text not null,
  contato         text not null,
  status          text not null default 'INSCRITO' check (status in ('INSCRITO', 'APROVADO_TRIAGEM', 'REPROVADO_TRIAGEM', 'SELECIONADO', 'NAO_SELECIONADO', 'ADMITIDO')),
  motivo_decisao  text,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);
create index if not exists idx_candidatura_tenant on candidatura (tenant_id, vaga_id, status);

drop trigger if exists trg_candidatura_updated on candidatura;
create trigger trg_candidatura_updated before update on candidatura
  for each row execute function set_atualizado_em();

alter table candidatura enable row level security;
drop policy if exists p_candidatura_tenant on candidatura;
create policy p_candidatura_tenant on candidatura
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
