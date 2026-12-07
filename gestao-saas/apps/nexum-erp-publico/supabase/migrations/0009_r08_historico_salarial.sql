-- =====================================================================
-- 0009_r08_historico_salarial.sql — R08: alteração salarial retroativa
-- com versionamento (trilha).
--
-- empregado.salario_base (0003_folha.sql) guarda só o valor atual — toda
-- alteração hoje é um upsert que sobrescreve sem deixar rastro. Esta
-- migração adiciona a tabela historico_salarial (a trilha) e a função
-- alterar_salario_empregado, que grava a mudança + o audit_log numa
-- única transação — mesmo molde de liquidar_nota_fiscal (0005). Não
-- altera o fluxo de POST /api/folha/calcular nem a tabela empregado além
-- da própria coluna salario_base já existente.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists historico_salarial (
  id                   uuid primary key default uuid_generate_v4(),
  tenant_id            uuid not null references tenant (id),
  empregado_id         uuid not null references empregado (id),
  salario_anterior     numeric(14,2) not null check (salario_anterior > 0),
  salario_novo         numeric(14,2) not null check (salario_novo > 0),
  competencia_vigencia text not null check (competencia_vigencia ~ '^\d{4}-\d{2}$'),
  motivo               text not null,
  criado_em            timestamptz not null default now()
);
create index if not exists idx_historico_salarial_tenant on historico_salarial (tenant_id, empregado_id);

alter table historico_salarial enable row level security;

drop policy if exists p_historico_salarial_tenant on historico_salarial;
create policy p_historico_salarial_tenant on historico_salarial
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

-- =====================================================================
-- Função de negócio: alterar_salario_empregado
--
-- Executa, em UMA transação: (1) guarda o salário anterior, (2) atualiza
-- empregado.salario_base, (3) grava a linha em historico_salarial (a
-- trilha), (4) grava audit_log (antes/depois — exigido como evidência).
-- Se o empregado não existe, ou o novo salário é igual ao atual, a
-- função lança exceção e nada é gravado.
-- =====================================================================
create or replace function alterar_salario_empregado(
  p_tenant_id uuid,
  p_empregado_id uuid,
  p_salario_novo numeric,
  p_competencia_vigencia text,
  p_motivo text
)
returns jsonb
language plpgsql
as $$
declare
  v_empregado       empregado%rowtype;
  v_salario_anterior numeric(14,2);
  v_historico_id    uuid;
begin
  select * into v_empregado from empregado
    where id = p_empregado_id and tenant_id = p_tenant_id for update;
  if not found then
    raise exception 'EMPREGADO_NAO_ENCONTRADO: empregado informado não existe neste tenant.';
  end if;

  if v_empregado.salario_base = p_salario_novo then
    raise exception 'SEM_ALTERACAO: novo salário é igual ao atual (R$ %).', p_salario_novo;
  end if;

  v_salario_anterior := v_empregado.salario_base;

  update empregado set salario_base = p_salario_novo where id = v_empregado.id;

  insert into historico_salarial (tenant_id, empregado_id, salario_anterior, salario_novo, competencia_vigencia, motivo)
    values (p_tenant_id, v_empregado.id, v_salario_anterior, p_salario_novo, p_competencia_vigencia, p_motivo)
    returning id into v_historico_id;

  insert into audit_log (tenant_id, ator_id, acao, entidade, entidade_id, antes, depois)
    values (
      p_tenant_id, null, 'UPDATE', 'empregado', v_empregado.id::text,
      jsonb_build_object('salario_base', v_salario_anterior),
      jsonb_build_object('salario_base', p_salario_novo, 'competencia_vigencia', p_competencia_vigencia, 'motivo', p_motivo)
    );

  return jsonb_build_object(
    'historicoId', v_historico_id,
    'empregado', jsonb_build_object('id', v_empregado.id, 'matricula', v_empregado.matricula, 'nome', v_empregado.nome),
    'salarioAnterior', v_salario_anterior,
    'salarioNovo', p_salario_novo,
    'competenciaVigencia', p_competencia_vigencia,
    'motivo', p_motivo
  );
end;
$$;
