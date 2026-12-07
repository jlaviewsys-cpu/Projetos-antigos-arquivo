-- =====================================================================
-- 0010_r07_provisao_ferias.sql — R07: férias + atualização de provisões
-- financeiras.
--
-- provisao_ferias é um livro-razão simples (não partida dobrada completa,
-- isso é escopo do R22): cada linha é um evento (ACUMULO mensal ou
-- PAGAMENTO ao programar férias) já com o saldo resultante gravado.
-- programacao_ferias é a "escala". As duas RPCs abaixo seguem o mesmo
-- molde atômico de liquidar_nota_fiscal (0005) e alterar_salario_empregado
-- (0009) — nada é gravado se a regra de negócio falhar (ex.: saldo de
-- provisão insuficiente pra pagar as férias).
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

create table if not exists provisao_ferias (
  id           uuid primary key default uuid_generate_v4(),
  tenant_id    uuid not null references tenant (id),
  empregado_id uuid not null references empregado (id),
  competencia  text not null check (competencia ~ '^\d{4}-\d{2}$'),
  tipo         text not null check (tipo in ('ACUMULO', 'PAGAMENTO')),
  valor        numeric(14,2) not null check (valor > 0),
  saldo_apos   numeric(14,2) not null,
  criado_em    timestamptz not null default now(),
  unique (tenant_id, empregado_id, competencia, tipo)
);
create index if not exists idx_provisao_ferias_tenant on provisao_ferias (tenant_id, empregado_id, criado_em desc);

create table if not exists programacao_ferias (
  id                 uuid primary key default uuid_generate_v4(),
  tenant_id          uuid not null references tenant (id),
  empregado_id       uuid not null references empregado (id),
  data_inicio        date not null,
  dias               int not null check (dias between 1 and 30),
  valor_pago         numeric(14,2) not null,
  provisao_evento_id uuid references provisao_ferias (id),
  criado_em          timestamptz not null default now()
);
create index if not exists idx_programacao_ferias_tenant on programacao_ferias (tenant_id, data_inicio);

alter table provisao_ferias     enable row level security;
alter table programacao_ferias  enable row level security;

drop policy if exists p_provisao_ferias_tenant on provisao_ferias;
create policy p_provisao_ferias_tenant on provisao_ferias
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

drop policy if exists p_programacao_ferias_tenant on programacao_ferias;
create policy p_programacao_ferias_tenant on programacao_ferias
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

-- =====================================================================
-- Função de negócio: acumular_provisao_ferias
-- Registra o acúmulo mensal (salário/12 × 4/3) e grava o saldo resultante.
-- Não deixa duplicar a mesma competência (unique constraint + checagem
-- explícita, pra devolver mensagem legível em vez do erro cru do banco).
-- =====================================================================
create or replace function acumular_provisao_ferias(p_tenant_id uuid, p_empregado_id uuid, p_competencia text)
returns jsonb
language plpgsql
as $$
declare
  v_empregado    empregado%rowtype;
  v_saldo_atual  numeric(14,2);
  v_valor        numeric(14,2);
  v_saldo_novo   numeric(14,2);
  v_evento_id    uuid;
begin
  select * into v_empregado from empregado
    where id = p_empregado_id and tenant_id = p_tenant_id for update;
  if not found then
    raise exception 'EMPREGADO_NAO_ENCONTRADO: empregado informado não existe neste tenant.';
  end if;

  if exists (
    select 1 from provisao_ferias
    where tenant_id = p_tenant_id and empregado_id = p_empregado_id
      and competencia = p_competencia and tipo = 'ACUMULO'
  ) then
    raise exception 'ACUMULO_JA_REGISTRADO: já existe acúmulo de provisão de % para %.', p_competencia, v_empregado.nome;
  end if;

  select saldo_apos into v_saldo_atual from provisao_ferias
    where tenant_id = p_tenant_id and empregado_id = p_empregado_id
    order by criado_em desc limit 1;
  v_saldo_atual := coalesce(v_saldo_atual, 0);

  v_valor := round(v_empregado.salario_base / 12 * (4.0/3.0), 2);
  v_saldo_novo := v_saldo_atual + v_valor;

  insert into provisao_ferias (tenant_id, empregado_id, competencia, tipo, valor, saldo_apos)
    values (p_tenant_id, p_empregado_id, p_competencia, 'ACUMULO', v_valor, v_saldo_novo)
    returning id into v_evento_id;

  insert into audit_log (tenant_id, ator_id, acao, entidade, entidade_id, antes, depois)
    values (
      p_tenant_id, null, 'CREATE', 'provisao_ferias', v_evento_id::text,
      jsonb_build_object('saldo_anterior', v_saldo_atual),
      jsonb_build_object('competencia', p_competencia, 'valor', v_valor, 'saldo_novo', v_saldo_novo)
    );

  return jsonb_build_object(
    'empregado', jsonb_build_object('id', v_empregado.id, 'matricula', v_empregado.matricula, 'nome', v_empregado.nome),
    'competencia', p_competencia,
    'valor', v_valor,
    'saldoAnterior', v_saldo_atual,
    'saldoNovo', v_saldo_novo
  );
end;
$$;

-- =====================================================================
-- Função de negócio: programar_ferias
-- Calcula o valor a pagar (salário/30 × dias × 4/3) e só grava se a
-- provisão acumulada cobrir o valor — senão RAISE EXCEPTION e nada é
-- gravado (o bloqueio real exigido como evidência de "provisão
-- atualizada" funcionando de verdade, mesmo padrão do R20/R22).
-- =====================================================================
create or replace function programar_ferias(p_tenant_id uuid, p_empregado_id uuid, p_data_inicio date, p_dias int)
returns jsonb
language plpgsql
as $$
declare
  v_empregado      empregado%rowtype;
  v_saldo_atual    numeric(14,2);
  v_valor          numeric(14,2);
  v_saldo_novo     numeric(14,2);
  v_evento_id      uuid;
  v_programacao_id uuid;
begin
  select * into v_empregado from empregado
    where id = p_empregado_id and tenant_id = p_tenant_id for update;
  if not found then
    raise exception 'EMPREGADO_NAO_ENCONTRADO: empregado informado não existe neste tenant.';
  end if;

  if p_dias < 1 or p_dias > 30 then
    raise exception 'DIAS_INVALIDOS: dias de férias deve ser entre 1 e 30 (recebido %).', p_dias;
  end if;

  select saldo_apos into v_saldo_atual from provisao_ferias
    where tenant_id = p_tenant_id and empregado_id = p_empregado_id
    order by criado_em desc limit 1;
  v_saldo_atual := coalesce(v_saldo_atual, 0);

  v_valor := round(v_empregado.salario_base / 30 * p_dias * (4.0/3.0), 2);

  if v_valor > v_saldo_atual then
    raise exception 'SALDO_PROVISAO_INSUFICIENTE: valor das férias de % (R$ %) excede a provisão acumulada (R$ %). Registre o acúmulo mensal antes.',
      v_empregado.nome, v_valor, v_saldo_atual;
  end if;

  v_saldo_novo := v_saldo_atual - v_valor;

  insert into provisao_ferias (tenant_id, empregado_id, competencia, tipo, valor, saldo_apos)
    values (p_tenant_id, p_empregado_id, to_char(p_data_inicio, 'YYYY-MM'), 'PAGAMENTO', v_valor, v_saldo_novo)
    returning id into v_evento_id;

  insert into programacao_ferias (tenant_id, empregado_id, data_inicio, dias, valor_pago, provisao_evento_id)
    values (p_tenant_id, p_empregado_id, p_data_inicio, p_dias, v_valor, v_evento_id)
    returning id into v_programacao_id;

  insert into audit_log (tenant_id, ator_id, acao, entidade, entidade_id, antes, depois)
    values (
      p_tenant_id, null, 'CREATE', 'programacao_ferias', v_programacao_id::text,
      jsonb_build_object('saldo_provisao_anterior', v_saldo_atual),
      jsonb_build_object('data_inicio', p_data_inicio, 'dias', p_dias, 'valor', v_valor, 'saldo_provisao_novo', v_saldo_novo)
    );

  return jsonb_build_object(
    'empregado', jsonb_build_object('id', v_empregado.id, 'matricula', v_empregado.matricula, 'nome', v_empregado.nome),
    'dataInicio', p_data_inicio,
    'dataFim', p_data_inicio + (p_dias - 1),
    'dias', p_dias,
    'valorPago', v_valor,
    'saldoProvisaoApos', v_saldo_novo
  );
end;
$$;
