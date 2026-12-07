-- =====================================================================
-- 0030_r04_jornada_trabalho.sql — R04: cadastro de diversas jornadas de
-- trabalho, atribuíveis a um empregado. O espelho de ponto (R05) passa
-- a exibir a jornada estabelecida do empregado, em vez de só a carga
-- horária mensal genérica das regras de CCT.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists jornada_trabalho (
  id                      uuid primary key default uuid_generate_v4(),
  tenant_id               uuid not null references tenant (id),
  nome                    text not null,
  dias_semana             jsonb not null, -- ["SEG","TER","QUA","QUI","SEX"]
  horario_entrada         text not null, -- "HH:MM"
  horario_saida           text not null, -- "HH:MM"
  carga_horaria_semanal   numeric(6,2) not null check (carga_horaria_semanal > 0),
  criado_em               timestamptz not null default now(),
  unique (tenant_id, nome)
);

alter table jornada_trabalho enable row level security;
drop policy if exists p_jornada_trabalho_tenant on jornada_trabalho;
create policy p_jornada_trabalho_tenant on jornada_trabalho
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

alter table empregado add column if not exists jornada_id uuid references jornada_trabalho (id);
