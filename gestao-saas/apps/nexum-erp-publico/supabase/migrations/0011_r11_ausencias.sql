-- =====================================================================
-- 0011_r11_ausencias.sql — R11: ausências e impacto no cálculo de
-- benefícios.
--
-- ausencia é um registro simples (não precisa de RPC atômica — é uma
-- única tabela + audit_log, sem múltiplos efeitos como R07/R08). A regra
-- de quais tipos de ausência reduzem o benefício é parametrizável na API
-- (não vive no banco) — mesmo espírito de RegrasFolha (R01).
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists ausencia (
  id           uuid primary key default uuid_generate_v4(),
  tenant_id    uuid not null references tenant (id),
  empregado_id uuid not null references empregado (id),
  data         date not null,
  tipo         text not null check (tipo in ('INJUSTIFICADA', 'JUSTIFICADA', 'ATESTADO')),
  dias         int not null check (dias > 0),
  criado_em    timestamptz not null default now()
);
create index if not exists idx_ausencia_tenant on ausencia (tenant_id, empregado_id, data);

alter table ausencia enable row level security;

drop policy if exists p_ausencia_tenant on ausencia;
create policy p_ausencia_tenant on ausencia
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));
