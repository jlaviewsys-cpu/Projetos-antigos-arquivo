-- =====================================================================
-- 0038_r38_painel_salvo.sql — R38: painel em tempo real com filtros
-- salvos. Guarda só a DEFINIÇÃO do filtro (dataset + condições) — os
-- dados são sempre buscados ao vivo no dataset (R24) quando o painel é
-- reaberto, nunca uma cópia congelada.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists painel_salvo (
  id          uuid primary key default uuid_generate_v4(),
  tenant_id   uuid not null references tenant (id),
  nome        text not null,
  dataset     text not null,
  filtros     jsonb not null default '[]'::jsonb,
  criado_em   timestamptz not null default now()
);
create index if not exists idx_painel_salvo_tenant on painel_salvo (tenant_id);

alter table painel_salvo enable row level security;
drop policy if exists p_painel_salvo_tenant on painel_salvo;
create policy p_painel_salvo_tenant on painel_salvo
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
