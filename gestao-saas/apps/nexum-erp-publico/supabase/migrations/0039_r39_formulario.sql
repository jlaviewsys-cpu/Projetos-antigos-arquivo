-- =====================================================================
-- 0039_r39_formulario.sql — R39: form builder genérico — criar
-- formulário e publicar para uso imediato. Campos e respostas vêm de
-- dado arbitrário informado na hora (cláusula 5.5).
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists formulario (
  id          uuid primary key default uuid_generate_v4(),
  tenant_id   uuid not null references tenant (id),
  titulo      text not null,
  descricao   text not null default '',
  campos      jsonb not null, -- CampoFormulario[]
  criado_em   timestamptz not null default now()
);
create index if not exists idx_formulario_tenant on formulario (tenant_id);

create table if not exists formulario_resposta (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  formulario_id uuid not null references formulario (id),
  respostas     jsonb not null, -- Record<campoId, valor>
  criado_em     timestamptz not null default now()
);
create index if not exists idx_formulario_resposta_tenant on formulario_resposta (tenant_id, formulario_id);

alter table formulario enable row level security;
drop policy if exists p_formulario_tenant on formulario;
create policy p_formulario_tenant on formulario
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

alter table formulario_resposta enable row level security;
drop policy if exists p_formulario_resposta_tenant on formulario_resposta;
create policy p_formulario_resposta_tenant on formulario_resposta
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
