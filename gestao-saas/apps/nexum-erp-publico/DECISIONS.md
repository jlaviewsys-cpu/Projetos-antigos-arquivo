# 🎯 DECISÕES ARQUITETURAIS

**Decisões tomadas e seu contexto. Leia quando tiver dúvidas sobre "por quê".**

---

## 2026-07-08 - Setup Inicial

### ✅ DECISION-001: Stack Tecnológico

**Decisão:** Node.js + React + PostgreSQL

**Por quê:**
- Node.js: rápido, boa comunidade, suporta SaaS
- React: interface moderna, reutilizável
- PostgreSQL: confiável, open-source, perfetto para MVP

**Alternativas consideradas:**
- Python/Django (mais lento pra MVP)
- Java/Spring (overkill pra POC)
- MongoDB (dados estruturados requerem SQL)

**Status:** ✅ Aprovado  
**Data:** 2026-07-08

---

### ✅ DECISION-002: Autenticação JWT

**Decisão:** Usar JWT para autenticação, não sessions

**Por quê:**
- Escalável para SaaS
- Stateless (importante pra múltiplos servidores)
- Simples de implementar no MVP

**Alternativas:**
- Sessions (mais acoplado)
- OAuth (overkill pra MVP)

**Status:** ✅ Aprovado  
**Data:** 2026-07-08

---

### ✅ DECISION-003: API REST (não GraphQL)

**Decisão:** Usar REST API simples

**Por quê:**
- Mais rápido de implementar
- Menos complexidade no MVP
- GraphQL depois se precisar

**Status:** ✅ Aprovado  
**Data:** 2026-07-08

---

### ✅ DECISION-004: Deploy Strategy

**Decisão:** Vercel (frontend) + Railway/Heroku (backend)

**Por quê:**
- Deploy rápido
- Grátis no início (importante pra POC)
- Fácil de escalar depois

**Status:** ⏳ A implementar  
**Data:** 2026-07-08

---

## 2026-07-08 (tarde) — Realinhamento à Prova de Conceito SPPREV

> Contexto: o alvo real é a **PoC da SPPREV em 06/08/2026** (42 requisitos, tudo-ou-nada).
> As decisões abaixo **substituem** DECISION-001 e DECISION-004. Ver `POC-PLANO.md`.

### ✅ DECISION-005: Stack moderna cloud-native (substitui DECISION-001 e -004)

**Decisão:** Supabase (Postgres região São Paulo + Auth + RLS) + Node.js/TypeScript (lógica pesada) + React/Next no Vercel. **DataFlex descartado.**

**Por quê:**
- Requisitos não-funcionais do edital (web 100%, TLS, SSO SAML/OIDC, REST/SOAP, responsivo, ambientes prod/homolog isolados) são nativos nessa stack e vão contra a corrente do DataFlex.
- Postgres+RLS entrega perfis/segregação (R32/R33) e trilha (R34); Supabase Auth entrega SSO (R35); Vercel entrega HTTPS/TLS (R31) e web (R37).
- **Claude Code é muito mais produtivo em TS/React/SQL do que em DataFlex** — é a alavanca de velocidade das duas contas Pro; DataFlex a sabotaria.
- Na PoC só se usa dado fictício (cláusula 3.13), então residência não bloqueia; ainda assim, Postgres em `sa-east-1` para não retrabalhar no contrato.

**Alternativas descartadas:** DataFlex (nicho, pool mínimo, desalinhado ao edital); Railway/Heroku (substituídos por Vercel + Supabase).

**Ativo do sócio (DataFlex):** aproveitado como **conhecimento de domínio** (regras de folha, financeiro, contábil), não como toolchain.

**Status:** ✅ Aprovado — **Data:** 2026-07-08

---

### ✅ DECISION-006: Coordenação por GitHub Issues + PRs (substitui o pipeline de markdown)

**Decisão:** Abandonar o fluxo OPUS→SONNET→HAIKU sincronizado por SYNC/STATUS/PLANEJAMENTO/DESENVOLVIMENTO/TAREFAS à mão. Adotar **GitHub Issues (1 requisito = 1 issue R01–R42) + Projects (board) + branches `feat/Rxx-*` + Pull Requests** com `main` protegida.

**Por quê:** o markdown manual gerou merge conflict com o repositório ainda vazio e não escala para dois devs em paralelo. Issues/PRs são o estado sincronizado nativamente pelo GitHub.

**Status:** ✅ Aprovado — **Data:** 2026-07-08

---


### ✅ DECISION-007: Infraestrutura pós-PoC — permanece Postgres/Supabase, com upgrade de plano

**Contexto:** preocupação legítima levantada em 09/07 — não adianta passar na PoC com uma
infra que precise ser trocada no contrato. Analisado o edital completo (`docs/edital/`).

**O que o edital exige do provedor (contrato, 36 meses):**
- Disponibilidade mínima mensal **99,5%** com glosas até 20% da fatura (Anexo I-B, 3.3)
- Regime 24×7×365 (TR 4.1.7); backups automáticos e alta disponibilidade
- LGPD (Cláusula 10ª da minuta); R42 aceita ISO 27001/SOC 2 **ou declaração de conformidade do data center**
- Hospedagem em nuvem é o modelo do objeto (Classe 163 — Hospedagem em TIC). **Não há exigência
  de datacenter próprio/governamental nem vedação a nuvem comercial.**

**Decisão:**
- **PoC:** Supabase **Pro**, 2 projetos em `sa-east-1` (homolog + prod → evidência R40/R41).
  Pro elimina o risco de pausa por inatividade (fatal no dia 06/08) e dá backup diário.
- **Contrato:** continuar em Supabase subindo para **Team/Enterprise** (SLA contratual, SOC 2,
  mesma região). O código não muda em nada.
- **Rotas de saída (se algo mudar):** o sistema é Postgres puro (schema, RLS, SQL portáveis) —
  (a) Supabase self-hosted em qualquer infra; (b) Postgres gerenciado (ex.: RDS `sa-east-1`),
  trocando apenas a camada de Auth (que já usa OIDC/SAML padrão — R35).

**Consequência prática:** nenhum requisito do contrato obriga troca de stack. O acoplamento
específico ao Supabase se limita ao Auth, que é substituível por padrão de mercado.

**Status:** ✅ Aprovado — **Data:** 2026-07-09

---

### ✅ DECISION-008: Pós-pivô — 1 único projeto Supabase (não homolog+prod), revisa DECISION-007

**Contexto:** DECISION-007 previa 2 projetos Supabase (`homolog` + `prod`) porque o edital SPPREV
exigia evidência de ambientes isolados (R40/R41) para a Comissão avaliar. Em 10/07/2026 o projeto
foi desclassificado da disputa e virou **produto de carteira da Nexum** (ver CLAUDE.md) — sem
Comissão avaliando, sem prazo externo, sem contrato assinado ainda.

**Decisão:** manter só **1 projeto Supabase** (`nexumengenharia` / `GestaoSaaS`, ref
`fpbnixbasqnvjxinntfj`) enquanto o sistema for demonstrável/protótipo. R40/R41 (ambientes
isolados) voltam a ser exigência real assim que houver um **edital novo em disputa de verdade**
— aí sim replicar para homolog+prod antes de qualquer entrega à Comissão daquele processo.

**Consequência prática:** `docs/CONTAS.md` passa a listar 1 linha de Supabase, não 2. Migrações
(`0001`→`0002`→`0003`) rodam direto nesse projeto único.

**Status:** ✅ Aprovado — **Data:** 2026-07-14

---

### ✅ DECISION-009: Operações atômicas multi-tabela via função Postgres (RPC), não inserts sequenciais

**Contexto:** R22 exige liquidar uma nota fiscal disparando, **na mesma transação**, três efeitos
(baixa de empenho + lançamento contábil + incorporação patrimonial) — "tudo ou nada". O padrão
usado até aqui (R01/R05, R18, R27: inserts sequenciais via supabase-js, best-effort) **não é
atômico**: o REST do PostgREST não abre transação multi-tabela, então uma falha no meio deixa
gravação parcial.

**Decisão:** para operações que exigem atomicidade real, criar uma função Postgres
(`language plpgsql`) que executa todos os efeitos + validações num único bloco, com
`RAISE EXCEPTION` disparando rollback automático do Postgres em caso de erro de regra de negócio
(ex.: saldo de empenho insuficiente). A API chama via `client.rpc(nome_da_funcao, params)`
(service role, mesma confiança de hoje) em vez de múltiplos `.insert()`. Ver
`supabase/migrations/0005_contabil_patrimonio.sql` (função `liquidar_nota_fiscal`) como referência.

**Quando usar:** só quando o requisito exige atomicidade entre tabelas (raro — a maioria das
verticais não precisa). Para escrita simples ou best-effort, manter o padrão anterior
(`apps/api/src/*/persistencia.ts`) — é mais simples e já está testado nas 3 verticais.

**Status:** ✅ Aprovado — **Data:** 2026-07-18

---

### ✅ DECISION-010: Portfólio multi-sistema num único projeto Supabase, isolado por schema (revisa DECISION-008)

**Contexto:** a Nexum vai criar vários sistemas demo (um por edital/vertical de domínio),
reaproveitando a mesma conta Supabase (free tier) para não multiplicar custo antes de vender.
DECISION-008 já fixou "1 projeto Supabase" para este sistema; esta decisão estende isso para
**vários sistemas no mesmo projeto**, resolvendo o isolamento entre eles por **schema**, não por
projeto separado.

**Decisão:**
- Cada sistema do portfólio ocupa **um schema Postgres próprio** (este: `sistema_licitacao`).
  Nenhuma tabela/função/policy de negócio vai para `public`.
- Todas as migrações (`supabase/migrations/*.sql`) abrem com
  `set search_path = <schema_do_sistema>, public, extensions;`.
- O client Supabase (`apps/api/src/db/supabaseAdmin.ts`) lê o schema via env var
  `SUPABASE_SCHEMA` (`db: { schema }` no `createClient`), default `sistema_licitacao`.
- No Supabase Studio, cada schema novo precisa ser **exposto manualmente** em
  *Project Settings → Data API → Exposed schemas*, com cada tabela/função marcada
  individualmente em *Exposed tables*/*Exposed functions* — não existe "marcar tudo de um
  schema" na UI atual. Ver checklist em `docs/CHECKLIST-SCHEMA-NOVO.md`.
- **Venda de um sistema:** `pg_dump --schema=<nome> --schema-only|--data-only` → restore num
  projeto Supabase novo do cliente → atualizar env vars na Vercel daquele repositório. Script
  de migração ainda não existe — construir junto com o segundo sistema do portfólio.
- **Vercel/GitHub:** continuam 1 projeto/repositório por sistema — só o banco é compartilhado.
  ⚠️ **Revisado por DECISION-012** (2026-07-21): por enquanto, Vercel e GitHub também são
  compartilhados entre sistemas, não só o Supabase.

**Por quê:** free tier do Supabase cobra por projeto ativo; rodar N projetos pausa os que não
recebem tráfego. Um projeto único com N schemas mantém todos os demos ativos e simplifica o
gerenciamento de credenciais (1 `SUPABASE_URL`/chave por conta, não N).

**Trade-off aceito:** os passos de "expor schema/tabela/função" no Studio são manuais e repetem
a cada sistema novo — não há automação hoje. Validado de ponta a ponta em 2026-07-18 rodando o
fluxo do R22 (`empenho → nota fiscal → liquidar_nota_fiscal`) contra `sistema_licitacao`.

**Status:** ✅ Aprovado — **Data:** 2026-07-18

---

### ✅ DECISION-011: Escopo ampliado pós-pivô — módulos R43+ além dos 42 originais

**Contexto:** o sistema virou produto de carteira da Nexum para futuros editais do mesmo
objeto (não só SPPREV). Uma leitura completa do edital original + comparação com 2 editais
parecidos de outros órgãos revelou módulos que nenhum dos 42 requisitos (R01–R42) cobre —
mesmo com os 42 completos, o produto não estaria pronto pra qualquer prefeitura/órgão
parecido.

**Decisão:** consolidar a lista de módulos faltantes como backlog novo, numerado a partir de
**R43** (sem renumerar os 42 originais, que continuam o backlog imediato/prioritário). Lista
completa e o que já está parcialmente coberto pelos 42: ver `POC-PLANO.md`, seção 9.

Resumo do que falta do zero: licitação/pregão eletrônico interno; recrutamento e seleção;
carreira e mobilidade interna; avaliação comportamental (DISC); tipos específicos de
benefício (creche, assistência médica, conselheiros, SST); portal de autoatendimento do
colaborador/gestor; dashboards preditivos; motor de workflow/BPM genérico reutilizável; motor
de integrações plugável (arquitetura de conector); GRC como módulo dedicado; protocolo e
tramitação de processos.

**Por quê:** decidir agora que isso é backlog **novo** (R43+), não uma reinterpretação dos 42
existentes, evita confundir o que já está avaliado/fechado com o que ainda nem foi
especificado — e evita retrabalho de renumeração no meio do desenvolvimento.

**Status:** ✅ Aprovado — **Data:** 2026-07-21

---

### ✅ DECISION-012: GitHub/Vercel também compartilhados entre sistemas do portfólio (revisa DECISION-010)

**Contexto:** DECISION-010 já unificou o Supabase (1 projeto, N schemas). Mas a frase final
daquela decisão ("Vercel/GitHub: continuam 1 projeto/repositório por sistema") não reflete
mais o plano real: por enquanto, **antes da primeira venda**, todos os sistemas da Nexum
(inclusive este) ficam no MESMO repositório GitHub (`nexumengenharia/gestao-saas`), na MESMA
conta, no MESMO projeto Vercel — não só o banco.

**Decisão:**
- Repositório, conta GitHub e projeto Vercel são **compartilhados** entre todos os sistemas
  do portfólio enquanto nenhum for vendido.
- Cada sistema mora em `apps/<nome-do-sistema>/` (este sistema: `apps/nexum-erp-publico/`,
  ver reorganização de pastas desta mesma sessão) — isolamento é por **pasta**, não por repo.
- Issues de cada sistema levam a label `sistema:<nome-do-sistema>` (este:
  `sistema:nexum-erp-publico`) para distinguir no board compartilhado.
- **Na venda de um sistema:** extrair o código da sua pasta `apps/<sistema>/` pra um
  repositório novo, conta GitHub nova (plano Pro), projeto Vercel novo, projeto Supabase novo
  (`pg_dump --schema=<nome>` → restore, já previsto em DECISION-010). Script/checklist desse
  processo de extração ainda não existe — construir quando a primeira venda acontecer.

**Por quê:** manter tudo num lugar só reduz o overhead de gerenciar N contas/projetos/repos
enquanto nenhum sistema gera receita — o custo de organizar por pasta é bem menor que o custo
de manter infraestrutura duplicada sem necessidade ainda.

**Status:** ✅ Aprovado — **Data:** 2026-07-21

---

## ❓ DECISÕES PENDENTES

- [ ] Teste framework (Jest? Vitest? Mocha?)
- [ ] Real-time (WebSockets vs polling?)
- [ ] Cache strategy (Redis depois?)
- [ ] File storage (S3? Cloudinary?)

**Nota:** Decidir quando chegar nesses pontos, não agora.

---

**Última atualização:** 2026-07-08
