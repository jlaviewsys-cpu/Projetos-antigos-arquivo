-- =====================================================================
-- 0005_contabil_patrimonio.sql — R22: liquidação integrada (empenho +
-- lançamento contábil + incorporação patrimonial), em UMA transação.
--
-- Diferença em relação às migrações anteriores: além das tabelas, esta
-- migração cria a função `liquidar_nota_fiscal`, que executa os três
-- efeitos exigidos pelo requisito dentro de um único bloco plpgsql —
-- se qualquer passo falhar (ex.: saldo do empenho insuficiente), o
-- Postgres reverte TUDO automaticamente (rollback). É o primeiro RPC de
-- negócio do projeto (ver DECISIONS.md) porque o REST do PostgREST não
-- abre transação multi-tabela — inserts sequenciais via supabase-js
-- (o padrão usado em R05/R18/R27) não garantem atomicidade.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

-- ---------------------------------------------------------------------
-- Empenho: origem do compromisso orçamentário. valor_liquidado sobe a
-- cada liquidação; saldo = valor_empenhado - valor_liquidado.
-- ---------------------------------------------------------------------
create table if not exists empenho (
  id              uuid primary key default uuid_generate_v4(),
  tenant_id       uuid not null references tenant (id),
  numero          text not null,
  fornecedor      text not null,
  descricao       text not null,
  valor_empenhado numeric(14,2) not null check (valor_empenhado > 0),
  valor_liquidado numeric(14,2) not null default 0 check (valor_liquidado >= 0),
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  unique (tenant_id, numero),
  check (valor_liquidado <= valor_empenhado)
);
create index if not exists idx_empenho_tenant on empenho (tenant_id, numero);

drop trigger if exists trg_empenho_updated on empenho;
create trigger trg_empenho_updated before update on empenho
  for each row execute function set_atualizado_em();

-- ---------------------------------------------------------------------
-- Nota fiscal do bem permanente a liquidar. liquidada vira true dentro
-- da mesma transação da função liquidar_nota_fiscal (nunca fora dela).
-- ---------------------------------------------------------------------
create table if not exists nota_fiscal (
  id             uuid primary key default uuid_generate_v4(),
  tenant_id      uuid not null references tenant (id),
  numero         text not null,
  fornecedor     text not null,
  descricao_bem  text not null,
  valor          numeric(14,2) not null check (valor > 0),
  empenho_id     uuid not null references empenho (id),
  liquidada      boolean not null default false,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  unique (tenant_id, numero)
);
create index if not exists idx_nota_fiscal_tenant on nota_fiscal (tenant_id, empenho_id);

drop trigger if exists trg_nota_fiscal_updated on nota_fiscal;
create trigger trg_nota_fiscal_updated before update on nota_fiscal
  for each row execute function set_atualizado_em();

-- ---------------------------------------------------------------------
-- Plano de contas mínimo (PoC). A função garante as 2 contas padrão na
-- primeira liquidação de cada tenant (insert ... on conflict do nothing).
-- ---------------------------------------------------------------------
create table if not exists conta_contabil (
  id         uuid primary key default uuid_generate_v4(),
  tenant_id  uuid not null references tenant (id),
  codigo     text not null,
  nome       text not null,
  natureza   text not null check (natureza in ('ATIVO', 'PASSIVO')),
  criado_em  timestamptz not null default now(),
  unique (tenant_id, codigo)
);

-- ---------------------------------------------------------------------
-- Liquidação: âncora que amarra nota fiscal + empenho + os efeitos
-- gerados (lançamento contábil e bem patrimonial referenciam liquidacao_id).
-- Imutável após criada (sem atualizado_em/trigger — como extrato_importado).
-- ---------------------------------------------------------------------
create table if not exists liquidacao (
  id             uuid primary key default uuid_generate_v4(),
  tenant_id      uuid not null references tenant (id),
  nota_fiscal_id uuid not null references nota_fiscal (id),
  empenho_id     uuid not null references empenho (id),
  valor          numeric(14,2) not null,
  data           date not null default current_date,
  criado_em      timestamptz not null default now()
);
create index if not exists idx_liquidacao_tenant on liquidacao (tenant_id, nota_fiscal_id);

-- ---------------------------------------------------------------------
-- Lançamento contábil (cabeçalho) + partidas (linhas D/C). Partida
-- dobrada: a função sempre grava ΣD = ΣC.
-- ---------------------------------------------------------------------
create table if not exists lancamento_contabil (
  id            uuid primary key default uuid_generate_v4(),
  tenant_id     uuid not null references tenant (id),
  liquidacao_id uuid not null references liquidacao (id),
  data          date not null default current_date,
  historico     text not null,
  criado_em     timestamptz not null default now()
);
create index if not exists idx_lancamento_tenant on lancamento_contabil (tenant_id, liquidacao_id);

create table if not exists partida_contabil (
  id             uuid primary key default uuid_generate_v4(),
  tenant_id      uuid not null references tenant (id),
  lancamento_id  uuid not null references lancamento_contabil (id) on delete cascade,
  conta_id       uuid not null references conta_contabil (id),
  tipo           text not null check (tipo in ('D', 'C')),
  valor          numeric(14,2) not null check (valor > 0),
  criado_em      timestamptz not null default now()
);
create index if not exists idx_partida_tenant on partida_contabil (tenant_id, lancamento_id);

-- ---------------------------------------------------------------------
-- Incorporação ao patrimônio. tombamento gerado pela função
-- (TOMB-{ano}-{sequencial por tenant}).
-- ---------------------------------------------------------------------
create table if not exists bem_patrimonial (
  id                uuid primary key default uuid_generate_v4(),
  tenant_id         uuid not null references tenant (id),
  tombamento        text not null,
  descricao         text not null,
  valor_aquisicao   numeric(14,2) not null,
  liquidacao_id     uuid not null references liquidacao (id),
  nota_fiscal_id    uuid not null references nota_fiscal (id),
  data_incorporacao date not null default current_date,
  criado_em         timestamptz not null default now(),
  unique (tenant_id, tombamento)
);

-- ---------------------------------------------------------------------
-- RLS — mesmo padrão das migrações anteriores em todas as 7 tabelas.
-- ---------------------------------------------------------------------
alter table empenho             enable row level security;
alter table nota_fiscal         enable row level security;
alter table conta_contabil      enable row level security;
alter table liquidacao          enable row level security;
alter table lancamento_contabil enable row level security;
alter table partida_contabil    enable row level security;
alter table bem_patrimonial     enable row level security;

drop policy if exists p_empenho_tenant on empenho;
create policy p_empenho_tenant on empenho
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

drop policy if exists p_nota_fiscal_tenant on nota_fiscal;
create policy p_nota_fiscal_tenant on nota_fiscal
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

drop policy if exists p_conta_contabil_tenant on conta_contabil;
create policy p_conta_contabil_tenant on conta_contabil
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

drop policy if exists p_liquidacao_tenant on liquidacao;
create policy p_liquidacao_tenant on liquidacao
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

drop policy if exists p_lancamento_contabil_tenant on lancamento_contabil;
create policy p_lancamento_contabil_tenant on lancamento_contabil
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

drop policy if exists p_partida_contabil_tenant on partida_contabil;
create policy p_partida_contabil_tenant on partida_contabil
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

drop policy if exists p_bem_patrimonial_tenant on bem_patrimonial;
create policy p_bem_patrimonial_tenant on bem_patrimonial
  for all using (tenant_id = (select tenant_id from profile where id = auth.uid()));

-- =====================================================================
-- Função de negócio: liquidar_nota_fiscal
--
-- Executa, em UMA transação (tudo-ou-nada):
--   1. Baixa do empenho (valor_liquidado += valor da NF)
--   2. Lançamento contábil em partida dobrada (D Bens Móveis / C Fornecedores)
--   3. Incorporação ao patrimônio (novo bem com tombamento)
--   4. Fecha a nota fiscal (liquidada = true)
--   5. Grava audit_log
--
-- Se a NF já estiver liquidada, ou o saldo do empenho for insuficiente,
-- a função lança exceção (RAISE EXCEPTION) e o Postgres desfaz TUDO —
-- nenhuma linha é gravada em nenhuma das tabelas. É essa a prova de
-- atomicidade que a evidência do R22 exige.
--
-- Chamada pela API via supabase.rpc('liquidar_nota_fiscal', { p_tenant_id, p_nota_fiscal_id }),
-- usando a service_role key (o backend já é a camada confiável — não
-- precisa de security definer; RLS é contornada pela própria service role,
-- assim como no resto da API, ver apps/api/src/db/supabaseAdmin.ts).
-- =====================================================================
create or replace function liquidar_nota_fiscal(p_tenant_id uuid, p_nota_fiscal_id uuid)
returns jsonb
language plpgsql
as $$
declare
  v_nf                 nota_fiscal%rowtype;
  v_empenho             empenho%rowtype;
  v_saldo_anterior      numeric(14,2);
  v_conta_bens          uuid;
  v_conta_fornecedores  uuid;
  v_liquidacao_id       uuid;
  v_lancamento_id       uuid;
  v_bem_id              uuid;
  v_tombamento          text;
  v_seq                 int;
begin
  -- Lock da NF e do empenho dentro da transação (evita corrida entre liquidações simultâneas).
  select * into v_nf from nota_fiscal
    where id = p_nota_fiscal_id and tenant_id = p_tenant_id for update;
  if not found then
    raise exception 'NOTA_FISCAL_NAO_ENCONTRADA: nota fiscal informada não existe neste tenant.';
  end if;

  if v_nf.liquidada then
    raise exception 'NOTA_FISCAL_JA_LIQUIDADA: a nota fiscal % já foi liquidada anteriormente.', v_nf.numero;
  end if;

  select * into v_empenho from empenho
    where id = v_nf.empenho_id and tenant_id = p_tenant_id for update;
  if not found then
    raise exception 'EMPENHO_NAO_ENCONTRADO: empenho da nota fiscal % não foi encontrado.', v_nf.numero;
  end if;

  v_saldo_anterior := v_empenho.valor_empenhado - v_empenho.valor_liquidado;
  if v_nf.valor > v_saldo_anterior then
    raise exception 'SALDO_INSUFICIENTE: nota fiscal % (R$ %) excede o saldo disponível do empenho % (R$ % de R$ % empenhado).',
      v_nf.numero, v_nf.valor, v_empenho.numero, v_saldo_anterior, v_empenho.valor_empenhado;
  end if;

  -- 1) Baixa de empenho.
  update empenho set valor_liquidado = valor_liquidado + v_nf.valor where id = v_empenho.id;

  -- Garante o plano de contas mínimo (primeira liquidação do tenant).
  insert into conta_contabil (tenant_id, codigo, nome, natureza)
    values (p_tenant_id, '1.2.3', 'Bens Móveis e Imóveis', 'ATIVO')
    on conflict (tenant_id, codigo) do nothing;
  insert into conta_contabil (tenant_id, codigo, nome, natureza)
    values (p_tenant_id, '2.1.3', 'Fornecedores a Pagar', 'PASSIVO')
    on conflict (tenant_id, codigo) do nothing;

  select id into v_conta_bens from conta_contabil where tenant_id = p_tenant_id and codigo = '1.2.3';
  select id into v_conta_fornecedores from conta_contabil where tenant_id = p_tenant_id and codigo = '2.1.3';

  insert into liquidacao (tenant_id, nota_fiscal_id, empenho_id, valor)
    values (p_tenant_id, v_nf.id, v_empenho.id, v_nf.valor)
    returning id into v_liquidacao_id;

  -- 2) Lançamento contábil (partida dobrada: D Bens Móveis / C Fornecedores).
  insert into lancamento_contabil (tenant_id, liquidacao_id, historico)
    values (p_tenant_id, v_liquidacao_id, format('Aquisição de bem permanente — NF %s (%s)', v_nf.numero, v_nf.descricao_bem))
    returning id into v_lancamento_id;

  insert into partida_contabil (tenant_id, lancamento_id, conta_id, tipo, valor)
    values (p_tenant_id, v_lancamento_id, v_conta_bens, 'D', v_nf.valor);
  insert into partida_contabil (tenant_id, lancamento_id, conta_id, tipo, valor)
    values (p_tenant_id, v_lancamento_id, v_conta_fornecedores, 'C', v_nf.valor);

  -- 3) Incorporação ao patrimônio.
  select count(*) + 1 into v_seq from bem_patrimonial
    where tenant_id = p_tenant_id and tombamento like ('TOMB-' || extract(year from now())::text || '-%');
  v_tombamento := format('TOMB-%s-%s', extract(year from now())::text, lpad(v_seq::text, 4, '0'));

  insert into bem_patrimonial (tenant_id, tombamento, descricao, valor_aquisicao, liquidacao_id, nota_fiscal_id)
    values (p_tenant_id, v_tombamento, v_nf.descricao_bem, v_nf.valor, v_liquidacao_id, v_nf.id)
    returning id into v_bem_id;

  -- 4) Fecha a nota fiscal.
  update nota_fiscal set liquidada = true where id = v_nf.id;

  -- 5) Trilha de auditoria (R34) — um único registro com os três efeitos.
  insert into audit_log (tenant_id, ator_id, acao, entidade, entidade_id, antes, depois)
    values (
      p_tenant_id, null, 'CREATE', 'liquidacao', v_liquidacao_id::text,
      jsonb_build_object('empenho_saldo_anterior', v_saldo_anterior, 'nota_fiscal_liquidada', false),
      jsonb_build_object(
        'empenho_id', v_empenho.id, 'empenho_numero', v_empenho.numero,
        'empenho_saldo_novo', v_saldo_anterior - v_nf.valor,
        'lancamento_id', v_lancamento_id, 'bem_id', v_bem_id, 'tombamento', v_tombamento,
        'valor', v_nf.valor
      )
    );

  return jsonb_build_object(
    'liquidacaoId', v_liquidacao_id,
    'empenho', jsonb_build_object(
      'id', v_empenho.id, 'numero', v_empenho.numero,
      'valorEmpenhado', v_empenho.valor_empenhado,
      'saldoAnterior', v_saldo_anterior,
      'saldoNovo', v_saldo_anterior - v_nf.valor
    ),
    'lancamento', jsonb_build_object(
      'id', v_lancamento_id,
      'historico', format('Aquisição de bem permanente — NF %s (%s)', v_nf.numero, v_nf.descricao_bem),
      'partidas', jsonb_build_array(
        jsonb_build_object('conta', '1.2.3 Bens Móveis e Imóveis', 'tipo', 'D', 'valor', v_nf.valor),
        jsonb_build_object('conta', '2.1.3 Fornecedores a Pagar', 'tipo', 'C', 'valor', v_nf.valor)
      )
    ),
    'bem', jsonb_build_object(
      'id', v_bem_id, 'tombamento', v_tombamento,
      'descricao', v_nf.descricao_bem, 'valorAquisicao', v_nf.valor
    )
  );
end;
$$;
