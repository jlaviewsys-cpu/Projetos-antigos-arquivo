-- =====================================================================
-- 0006_esocial.sql — R03/R15: rastreio dos eventos enviados ao eSocial
-- (S-2220 exame ocupacional, S-2300 estagiário). Segue as convenções de
-- 0004_siafem.sql: tenant_id + RLS + updated_at + audit via app.
--
-- Grava o evento com status 'gerado' assim que o XML é montado (mesmo que o
-- envio real falhe depois) — a evidência exigida pelo requisito inclui "o que
-- foi gerado", não só "o que foi confirmado pelo governo". A API atualiza para
-- 'enviado'/'processado'/'rejeitado' conforme a resposta do webservice.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists evento_esocial (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  tipo          text not null check (tipo in ('S-2220', 'S-2300')),
  cpf           text not null,
  payload       jsonb not null,           -- dados de entrada (explicabilidade)
  xml_gerado    text not null,            -- XML assinado (ou não, se cert ausente) — evidência do envio
  protocolo     text,                     -- preenchido quando o envio é aceito
  status        text not null check (status in ('gerado', 'enviado', 'processado', 'rejeitado')),
  mensagem      text,                     -- explicabilidade do resultado (R03/R15)
  enviado_em    timestamptz,
  retorno_em    timestamptz,
  criado_por    uuid references profile (id),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists idx_evento_esocial_tenant on evento_esocial (tenant_id, tipo, criado_em desc);
create index if not exists idx_evento_esocial_protocolo on evento_esocial (tenant_id, protocolo);

drop trigger if exists trg_evento_esocial_updated on evento_esocial;
create trigger trg_evento_esocial_updated before update on evento_esocial
  for each row execute function set_atualizado_em();

alter table evento_esocial enable row level security;

drop policy if exists p_evento_esocial_tenant on evento_esocial;
create policy p_evento_esocial_tenant on evento_esocial
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

-- Lembrete (CONVENTIONS): a API grava em audit_log ao gerar o XML (acao='CREATE')
-- e ao atualizar o status após a tentativa de envio (acao='UPDATE').
