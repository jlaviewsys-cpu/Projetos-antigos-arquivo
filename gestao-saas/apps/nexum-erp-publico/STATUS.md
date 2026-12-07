# 🔄 STATUS ATUAL

> **Norte real: `POC-PLANO.md`.** Este arquivo é só um resumo do momento.
> As tarefas detalhadas vivem em **GitHub Issues** (R01–R42), não aqui.

---

## 📅 Data: 2026-08-02 — navegação agrupada + Visão geral ampliada

**PR #124 — menu lateral com expandir/recolher por tópico.** Os grupos do `app-sidebar.tsx`
(Folha e RH, Orçamento e financeiro, Contabilidade e integrações, Compras e contratos,
Governança e plataforma) agora abrem/recolhem ao clicar — aberto por padrão só o grupo da
tela atual, padrão inspirado no protótipo TranspControl (ver pendência de decisão abaixo).
Animação em CSS puro (`grid-template-rows`, sem desmontar o DOM), pra não quebrar os ícones
no modo "recolhido" (rail de ícones) do `Sidebar` inteiro.

**PR #125 — Visão geral com mais dados reais.** KPIs de 4 para 6 (soma total liquidado e
provisão de férias, antes ausentes da tela); novo gráfico **Panorama financeiro** (comparação
dos 4 valores monetários principais); novo painel **Saúde operacional** (Processos por prazo,
Licitações, eSocial e SIAFEM, cada um bom/atenção/crítico). Tudo a partir de endpoints já
existentes (`/api/r22/liquidacoes`, `/api/folha/ferias/provisoes`, `/api/protocolo/processos`,
`/api/licitacao`) — nenhum dado inventado (cláusula 5.5). Testado local com API+web rodando:
endpoints respondem `ok:true`, componentes renderizam sem erro (tenant local vazio → KPIs
zerados corretamente, sem quebrar).

**Dois componentes novos, reutilizáveis em qualquer módulo:** `components/bar-compare.tsx`
(barras de magnitude, já existia, reaproveitado) e `components/status-breakdown.tsx` (barra
empilhada bom/atenção/crítico com legenda — novo).

**Achado da sessão, ainda sem decisão:** existem dois protótipos separados de "Sistema de
Frota" — `apps/sistema-frota/` (dentro deste repositório, segue o padrão NX-1, 41 módulos
catalogados) e uma pasta solta fora do Git chamada "TranspControl" (mais telas prontas, não
versionada). Nenhum PR foi aberto pra esse sistema ainda — decisão de qual levar adiante
continua em aberto.

---

## 📅 Data: 2026-07-31 — fechamento da sessão NX-1: docs publicados + pendência registrada

**Diretrizes NX-1 já estão no contexto do sistema** — não é uma tarefa nova: `CLAUDE.md` (raiz e
deste sistema) e `CONVENTIONS.md` já citam as 11 regras invioláveis desde a sessão de 30/07 (PR
#117). Qualquer sessão futura (ou modelo novo) lê isso automaticamente ao abrir o projeto.

**Publicados nesta sessão** (existiam como arquivo solto, nunca comitados):
- `docs/modulos-e-requisitos.html` — cada módulo do sistema, o que faz, exigência do edital
  correspondente e como o sistema atende.
- `docs/teste-modulos-pendentes.html` — passo a passo de teste dos 15 módulos ainda sem
  validação manual (R04, R06, R09, R10, R13, R12, R14, R28, R30, R24, R26, R32/R33, R36, R38,
  R39), com checklist que persiste no navegador (localStorage) e barra de progresso.

### 📌 Pendência registrada para a próxima sessão (créditos semanais renovam)

**Trocar `supabase-js` por driver `pg` direto na API**, ainda na Fase 1 — ver diagnóstico
completo na seção de 30/07 abaixo ("🚧 Bloqueio real"). Resumo da decisão: não é urgente (o
sistema funciona normalmente hoje para demonstração/PoC), mas é a única peça que ainda amarra a
API ao Supabase e vai ficar mais cara de trocar quanto mais módulos novos forem construídos em
cima do cliente atual. Fazer **antes** do próximo lote de módulos novos, não depois.

Junto dela, seguem pendentes (sem urgência, mesma leva de decisão):
- R8 — interface de storage de arquivos com implementação dupla (Supabase/MinIO).
- R9 — revisão sistemática de dependências para capacidade offline.
- Teste decisivo de portabilidade (rodar o histórico de migrations num Postgres limpo, via
  Docker) — ainda não feito, sem Docker disponível nesta máquina.

**Também seguem no backlog, sem mudança:** R35 (SSO — precisa de um provedor OAuth externo
real), R40 (bancos de homologação/produção isolados — decisão de custo), e o teste manual dos
15 módulos listados em `docs/teste-modulos-pendentes.html`.

**⚠️ Nota de ferramenta:** o `gh` CLI não está instalado nesta máquina, então este progresso
**não** foi refletido em Issue/board do GitHub como o processo padrão pede — só aqui no
STATUS.md. Se quiser manter o rastreio oficial em Issues, `gh` precisa ser instalado e
autenticado (`gh auth login`) numa próxima sessão.

---

## 📅 Data: 2026-07-30 — adoção do padrão NX-1 (duas fases)

Adotado o **NX-1 — Estratégia de Desenvolvimento em Duas Fases** (documento na raiz do repo).
Fase 1 = Supabase + Vercel (barato, para desenvolver e vender). Fase 2 = Docker em nuvem
nacional + Keycloak + MinIO, após contrato — **sem reescrever código de negócio**.

### Diagnóstico inicial (medido no código, não estimado)

| Regra | Antes | Depois |
|---|---|---|
| R1 schema só por migration | ✅ | ✅ |
| R2 front nunca fala com banco | ✅ | ✅ |
| R3 `service_role` só no servidor | ✅ | ✅ |
| R4 colunas de auditoria | ❌ `criado_por` em 2, `atualizado_em` em 22, **`excluido_em` em 0** | ✅ todas as 63 tabelas |
| R5 sem `auth.users` | ❌ `profile.id references auth.users(id)` | ✅ tabela `usuario` com `provedor_id` |
| R6 policies sem `auth.uid()` | ❌ **65 usos em 35 arquivos** | ✅ todas com `app_tenant_id()` |
| R7 sem Edge Function | ✅ | ✅ |
| R8 interface de storage | ⚠️ base64 direto na tabela | ⚠️ pendente |
| R9 dependência offline | ⚠️ só `supabase-js` é específico | ⚠️ pendente |
| R10 ator no `audit_log` | ❌ `ator_id: null` em 27 arquivos | ✅ ator real |
| R10 `SET LOCAL` | ❌ | ❌ **bloqueado** — ver abaixo |
| R11 migration+teste+doc no PR | ✅ | ✅ |

**Placar: 5 conformes → 8 conformes.** Faltam R8, R9 e a metade do R10 que está bloqueada.

### O que mudou no banco (migrations 0000, 0040, 0041)

- **`usuario` substitui `profile`** — sem FK para `auth.users`. A coluna `provedor_id` guarda o
  id no provedor externo; na Fase 2 basta repopular essa coluna com o id do Keycloak.
- **`app_tenant_id()` / `app_usuario_id()`** — helpers em Postgres puro que leem
  `current_setting('app.*')`. Substituem `auth.uid()`, que não existe fora do Supabase.
- **Todas as policies reescritas em loop sobre o catálogo** (não uma a uma) — pega qualquer
  tabela com `tenant_id`, é idempotente e não esquece nenhuma.
- **Bloco de auditoria em todas as tabelas** — `criado_por`, `atualizado_em`, `atualizado_por`,
  `excluido_em` + índice parcial de "ativos" + trigger genérica de `atualizado_em`.
- **`0000_schema.sql` ganhou um andaime de compatibilidade.** Descoberta importante: as
  migrations 0001–0039 citam `auth.users`/`auth.uid()`, então **num Postgres limpo a 0001
  falharia** e o banco não poderia ser reconstruído do histórico — violando a R1 na prática.
  Os stubs são criados só se não existirem (no Supabase são inócuos) e a 0040 remove a
  dependência de vez.

### R10 — ator identificado (migration 0042 + contexto de requisição)

- `contexto/requisicao.ts` usa **AsyncLocalStorage**: carrega usuário/papel/IP pela cadeia de
  await, isolado entre requisições concorrentes (o R36 prevê múltiplos perfis simultâneos).
- `db/auditoria.ts` é o **ponto único** de gravação da trilha — módulo novo não consegue
  "esquecer" o ator. Nunca lança, sempre loga, devolve resultado (3 pontos já tratavam falha
  de auditoria como erro duro e continuam podendo).
- Migration 0042 semeia um `usuario` por papel, com `provedor_id` prefixado `demo:` — trivial
  de listar e limpar quando o Keycloak assumir na Fase 2.
- **Validado:** escrita com `x-papel-acesso: RH` grava ator real; eventos anteriores seguem
  sem ator, provando a diferença.

### 🚧 Bloqueio real: `SET LOCAL` exige trocar `supabase-js` por `pg`

A API fala com o banco via **supabase-js (PostgREST sobre HTTP)**, que gerencia a própria
transação por requisição. **Não existe forma de emitir `SET LOCAL` na mesma transação** — não
é escolha de implementação, é limite do cliente.

Duas consequências que precisam estar claras:

1. As policies com `app_tenant_id()` estão **corretas mas inertes** hoje: `service_role` ignora
   RLS e não há como setar a variável de sessão. Elas passam a valer de fato na Fase 2.
2. **`supabase-js` é o acoplamento de Fase 2 que ainda resta na API.** O NX-1 afirma que a
   `apps/api` "não muda" entre as fases — hoje ela mudaria, por causa desse cliente.

**Recomendação:** trocar `supabase-js` por driver `pg` direto ainda na Fase 1. É a mudança que
(a) desbloqueia o `SET LOCAL`, (b) liga as policies de verdade, e (c) elimina o último item da
API que não sobrevive à Fase 2. Não é urgente, mas quanto mais módulos forem criados sobre
`supabase-js`, mais cara fica.

### ⚠️ Ainda NÃO provado

O teste decisivo do NX-1 (item 9 da seção 7 do documento) é **rodar todo o histórico de
migrations numa máquina limpa, sem acesso ao Supabase**. Isso ainda não foi feito — depende de
Docker, que não está disponível nesta máquina. Até esse teste passar, a portabilidade está
*implementada e revisada*, mas não *comprovada*.

---

## 📅 Data: 2026-07-29 — 🚀 DEPLOY DE PRODUÇÃO NO AR

**URL pública do sistema:** https://nexum-erp-publico-web.vercel.app
**API:** https://nexum-erp-publico-api.vercel.app

Depois de meses com o deploy quebrado (registrado como risco em `status.json` desde o início),
a produção foi diagnosticada e corrigida ponta a ponta. Eram **7 problemas empilhados**, não um:

| # | Problema | Causa raiz | Correção |
|---|---|---|---|
| 1 | Site inacessível (redirecionava pro login Vercel) | Deployment Protection em "Standard Protection" — só libera domínio **customizado**, e o projeto só tem `*.vercel.app` | Desligado "Require Log In" nos 2 projetos |
| 2 | Deploy `BLOCKED` | Commit direto na `main` com identidade git local; plano Hobby não aceita colaborador em repo privado | Todo commit vai por PR + squash-merge (autor `nexumengenharia`) |
| 3 | Build "terminava" em 33ms sem compilar | Root Directory apontava `apps/nexum-erp-publico/api/api` (a pasta da função) em vez de `.../api` | Corrigido nas Settings |
| 4 | `ERR_MODULE_NOT_FOUND` em cadeia | 219 imports relativos sem extensão `.js`, sob `"type":"module"` (ESM puro). O `tsx` do dev local é tolerante e mascarava | Codemod em `api/` e `integrations/` — PRs #111, #112, #113 |
| 5 | Mesmo erro dentro de `@gestao/integrations` | O `exports` do package aponta pra `.ts`; o bundler da Vercel não transpila pacote alcançado via `node_modules` | Imports trocados para caminho relativo direto — PR #114 |
| 6 | Rotas aninhadas em 404 (`/api/bi` ok, `/api/bi/datasets` não) | A função catch-all `api/[...path].ts` resolvia só 1 segmento | Removida; `src/index.ts` agora sempre chama `app.listen()` — a Vercel detecta o **server entrypoint** e roteia tudo — PR #115 |
| 7 | Front chamando `localhost:3001` (`DNS_HOSTNAME_RESOLVED_PRIVATE`) | Env var `API_URL` nunca foi configurada no projeto web | Configurada como `https://nexum-erp-publico-api.vercel.app` (Production) |

**Além disso:** o Framework Preset do projeto da API estava em "Other" — a detecção do server
entrypoint (item 6) só funciona com o preset correto. Trocado para **Express**.

**Validado em produção:** `/health` 200; `/api/bi/datasets` e `/api/beneficiario/reembolsos`
retornando dado real do Supabase; 9 telas testadas (`/`, `/folha`, `/dependentes`, `/paineis`,
`/formularios`, `/performance`, `/lgpd`, `/bi`, `/workflow`) todas 200; RBAC do R33 funcionando
(perfil AUDITOR recebe 403 ao tentar escrever).

### ⚠️ Lições para não repetir
- **`"type": "module"` exige extensão `.js` em todo import relativo.** O `tsx` (dev) aceita sem;
  o Node real (produção) não. Se um import novo for criado sem extensão, quebra só em produção.
- **Express na Vercel:** usar o *server entrypoint* nativo (`src/index.ts` + `app.listen()` +
  Framework Preset "Express"), nunca função catch-all em `api/`.
- **Nunca commitar direto na `main`** — o plano Hobby bloqueia o deploy por autor não-colaborador.
- Os runtime logs da Vercel (`get_runtime_logs`) foram o que destravou o diagnóstico: o build
  passava "verde" enquanto a função crashava na invocação.

---

## 📅 Data: 2026-07-28 — 96,2% do sistema (51/53 issues)

**Diretriz do Nilton:** "vamos continuar no desenvolvimento do aplicativo até terminar 100% e
depois fazemos os testes... faça todos os módulos da melhor maneira possível, sem os mesmos
erros que modificamos" — substituiu a pausa nos 75% por continuar até esgotar o backlog
codificável, testando tudo no fim. Confirmado via GitHub Milestones: **51/53 = 96,2%**
(Milestone #1 Críticos 7/7, #2 Altos 10/11 — R35 em backlog, #3 Médios/baixos/documentais
23/24, #4 Escopo ampliado 11/11).

**8 requisitos construídos nesta sessão (mesmo ciclo completo: motor+testes → persistência
real no Supabase → rotas → tela → migração aplicada → curl smoke test → PR squash-merge →
issue fechada), nenhum ainda testado manualmente pelo Nilton:**

- **R24 — API REST de exportação para BI** (PR #104, fecha #31): catálogo de datasets
  (empregados, contratos, empenhos, notas fiscais, patrimônio) reaproveitando listagens já
  existentes — somente leitura. Tela `/bi` com URL copiável para o conector Web do Power BI.
- **R26 — Responsividade mobile do Workflow** (PR #105, fecha #32): lista de instâncias vira
  cards empilhados abaixo do breakpoint `sm` (a tabela de 5 colunas obrigava rolagem
  horizontal); botões Aprovar/Rejeitar ficam de largura total no mobile.
- **R32+R33 — Perfil de acesso / RBAC de demonstração** (PR #106, fecha #38 e #39 — o texto
  "Closes #38, #39" só linkou o primeiro automaticamente, #39 fechado manualmente depois):
  seletor de perfil no header (ADMIN/RH/FINANCEIRO/AUDITOR/RESTRITO), injetado como header
  `x-papel-acesso` via patch de `window.fetch`. RESTRITO não vê nem acessa `/folha`
  (sidebar filtrada + tela de "Acesso negado"); AUDITOR tem toda escrita bloqueada (403)
  globalmente via middleware — só leitura. **Sem Supabase Auth ainda — ver R35.**
- **R34 — Trilha/timeline de vida do documento**: fechado sem código (#40) — já satisfeito por
  `listarTrilhaAuditoria` no R52/GRC (filtra `audit_log` por entidade+id, com histórico
  expansível). A migração 0005 (R22/liquidação) já citava R34 explicitamente no comentário.
- **R36 — Log de acessos e tempo de resposta** (PR #107, fecha #42): middleware mede duração
  real de cada requisição (`process.hrtime`) num buffer circular em memória; `calcularEstatisticas`
  computa média/P95/taxa de erro. Tela `/performance`. **Bug pego no smoke test**: `req.path`
  mostrava o caminho relativo ao sub-router (ex. "/" em vez de "/api/dependente") — corrigido
  para `req.originalUrl`.
- **R38 — Painel em tempo real com filtros salvos** (PR #108, fecha #44): reaproveita o
  catálogo do R24; filtros (IGUAL/CONTÉM/MAIOR/MENOR) aplicados sobre dado buscado AO VIVO —
  o painel salvo guarda só a definição do filtro, nunca uma cópia congelada. Tela `/paineis`.
- **R39 — Form builder genérico** (PR #109, fecha #45): monta formulário com campos arbitrários
  (texto/número/data/seleção, obrigatoriedade, opções); publicar já deixa disponível para
  resposta — a mesma definição de campos valida a resposta e renderiza o form dinamicamente.
  Tela `/formularios`.
- **R41 — Documentação do fluxo de promoção Homologação→Produção** (PR #110, fecha #47):
  `DEPLOY.md` descreve o fluxo real (branch → PR → preview HTTPS isolado → review → squash-merge
  → deploy automático) e documenta com transparência que o banco Supabase é compartilhado entre
  produção e previews — por isso R40 continua em backlog (decisão de custo, não lacuna de código).

**4 issues fechadas sem código, por já estarem satisfeitas** (comentário de justificativa
postado em cada uma antes de fechar):
- **#40 (R34)**: já coberto pelo R52/GRC (ver acima).
- **#37 (R31 — HTTPS/TLS)**: garantia de plataforma do Vercel (TLS automático em todo domínio) —
  confirmado com um fetch direto no domínio de produção, handshake HTTPS bem-sucedido.
- **#48 (R42 — certificações de segurança)**: Vercel e Supabase têm atestação SOC 2 Type II
  vigente (confirmado ao vivo nas páginas oficiais de segurança de cada um) — citado como
  "declaração do Data Center", opção explicitamente aceita pelo próprio requisito.
- **#39 (R33)**: ver acima — já implementado no PR #106, só não linkou automaticamente.

**Só 2 issues seguem em aberto — e por motivo legítimo, não falta de esforço:**
- **R35 (#41) — SSO via Azure AD/Google**: exige registrar um app OAuth real num provedor de
  identidade externo (credenciais que não existem neste ambiente). Não dá para simular sem
  fabricar uma integração falsa — fica para quando essa infraestrutura existir de verdade.
- **R40 (#46) — Ambientes de produção/homologação com bases de dados isoladas**: a camada de
  aplicação já está isolada (preview deployments do Vercel, ver DEPLOY.md), mas o banco
  Supabase é um projeto único compartilhado (decisão de infra do portfólio, `DECISIONS.md`
  DECISION-012). Fechar de verdade exige Supabase Preview Branches (recurso pago) ou um
  segundo projeto Supabase — decisão de custo que cabe ao Nilton.

## ▶️ PRÓXIMA SESSÃO — leia isto primeiro
**Modelo:** 🟢 **Sonnet** (seguir `docs/PADRAO-VERTICAL.md`)

**Sistema em 96,2% (51/53) — codificavelmente completo.** Os 2 requisitos restantes (R35 SSO,
R40 bases isoladas) exigem decisões externas ao código (registrar app OAuth real, contratar
Supabase Preview Branches ou 2º projeto) — não há mais backlog para construir sem essas
decisões do Nilton primeiro.

**AÇÃO NECESSÁRIA DO NILTON:** testar manualmente TODOS os módulos construídos nas duas últimas
sessões (75%→96%) antes de qualquer coisa — nenhum dos 15 requisitos abaixo foi validado no
navegador ainda, só via curl/testes automatizados:
`/jornadas`, `/assinaturas`, `/capacitacao`, `/avaliacao-desempenho`, `/dependentes`,
`/beneficiarios`, `/lgpd`, `/bi`, `/paineis`, `/formularios`, `/performance`, `/workflow`
(responsividade mobile), o seletor de perfil de acesso no header (`/folha` com perfil
RESTRITO deve mostrar "Acesso negado"; perfil AUDITOR deve bloquear qualquer escrita).

**Depois do teste manual:**
1. Se o Nilton decidir sobre R35/R40 (contratar SSO ou Supabase Branches), retomar a partir daí.
2. Senão, sistema pronto para demonstração/venda no estado atual — próximo passo natural é
   deploy de produção real (Vercel) e revisão de conteúdo/apresentação, não mais código.

**Prompt de partida:** "Leia CLAUDE.md, STATUS.md e docs/PADRAO-VERTICAL.md. Continue pelo
PRÓXIMA SESSÃO do STATUS.md."

---

## 📅 Data: 2026-07-27 — checkpoint dos 75%

**Marco atingido nesta sessão:** o Nilton pediu para eu seguir construindo requisitos do
backlog de forma autônoma ("evite ao máximo as permissões, você tem permissão para fazer tudo
para criar esses módulos") até ultrapassar **75% do sistema** e então parar para teste manual.
Confirmado via GitHub Milestones: **40/53 issues fechadas = 75,5%** (Milestone #1 Críticos
7/7, #2 Altos 10/11 — R35 deliberadamente adiado, #3 Médios/baixos/documentais 12/24, #4
Escopo ampliado 11/11).

**7 requisitos construídos nesta sessão (ciclo completo: motor+testes → persistência real no
Supabase → rotas → tela → migração aplicada → curl smoke test → PR squash-merge → issue
fechada), todos ainda não testados manualmente pelo Nilton:**

- **R04 — Jornadas de trabalho** (PR #95, fecha #11): cadastro de jornada (dias da semana,
  horário, carga horária semanal); vínculo opcional em `empregado.jornada_id`. Tela `/jornadas`.
- **R06 — Assinatura do espelho de ponto** (PR #96, fecha #15): empregado e chefia assinam o
  espelho de uma competência; `unique(empregado, competência, papel)` impede assinatura
  duplicada. Tela `/assinaturas`.
- **R09 — Cursos de capacitação** (PR #97, fecha #17): cadastro de curso + inscrição de
  empregado, bloqueada quando o curso lota (`avaliarInscricaoCurso` conta inscritos reais).
  Tela `/capacitacao`.
- **R10 — Avaliação de desempenho** (PR #98, fecha #18): critérios/pesos informados na hora,
  nota final é média ponderada calculada em `calcularNotaFinal` (nunca hardcoded). Tela
  `/avaliacao-desempenho`, linhas de critério dinâmicas (adicionar/remover).
- **R13 — Cadastro de dependente** (PR #99, fecha #20): nome/nascimento/parentesco; idade
  calculada em tempo real. Tela `/dependentes`.
- **R12 — Beneficiário + reembolso com documento** (PR #100, fecha #14): CPF validado pelo
  algoritmo padrão de dígitos verificadores (`validarCpf`, sem lib externa); documento
  comprobatório enviado como base64 do navegador (sem bucket de storage configurado neste
  demo — decisão pragmática, documentado no código). Tela `/beneficiarios`.
- **R14 — Solicitação de benefício pelo empregado** (PR #101, fecha #21): reaproveitou o
  portal de autoatendimento (R48) — só adicionou `BENEFICIO` ao enum de tipo de solicitação,
  sem tabela nova; segregação de funções e fluxo de decisão já existentes se aplicam
  automaticamente.
- **R28 — Alerta de vencimento de contrato no dashboard** (PR #102, fecha #34): reaproveitou o
  endpoint `/api/contratos/alertas/vencimento` (já existia do R23) — só wiring novo em
  `web/app/page.tsx`, sem lógica nova no backend.
- **R30 — LGPD: anonimização/exclusão lógica de registro** (PR #103, fecha #36): anonimiza
  campos de dado pessoal (nome, CPF, matrícula) de um registro indicado (empregado, dependente
  ou beneficiário), restrito a uma **allowlist de campos por entidade**
  (`CAMPOS_ANONIMIZAVEIS` em `api/src/lgpd/motor.ts`) — nunca um campo arbitrário. Grava
  antes/depois numa tabela dedicada (`anonimizacao_lgpd`, relatório de auditoria exigido pelo
  requisito) + `audit_log` genérico. Tela `/lgpd`.

**3 issues fechadas sem código novo, por já estarem satisfeitas por trabalho anterior**
(comentário de justificativa postado em cada uma antes de fechar):
- **#28 (R21 — Portal do fornecedor: upload de NF, atualização de CND vencida)**: já coberto
  por `avaliarHabilitacaoFornecedor` no R52/GRC — vale a pena checar `/grc` primeiro se parecer
  faltando algo, mas o cenário do edital está implementado lá.
- **#35 (R29 — Workflow com alçadas em tempo real)**: já coberto pelo motor de workflow
  genérico do R50 (`/workflow`) — múltiplas etapas de aprovação com decisão em tempo real.
- **#43 (R37 — Acesso 100% via navegador, sem plugin/Java)**: satisfeito pela arquitetura
  desde o início (Next.js/React puro) — fechamento documental, sem código.

**Backlog que ficou de fora deste ciclo, deliberadamente** (mesmo tratamento do R35 em sessões
anteriores — não é esquecimento, é decisão registrada): R40/R41/R42 (infra/certificados
externos, sem código possível aqui), R32/R33/R34 (precisam de uma fundação real de Auth/RBAC
via Supabase Auth — grande demais para encaixar de forma segura neste ciclo), R31 (depende do
deploy Vercel ao vivo para demonstrar HTTPS, ainda pendente), R24/R26/R38/R39 (API de BI,
revisão de responsividade mobile, dashboard em tempo real com filtro, form builder genérico —
baixa prioridade, não abandonados).

## ▶️ PRÓXIMA SESSÃO — leia isto primeiro
**Modelo:** 🟢 **Sonnet** (seguir `docs/PADRAO-VERTICAL.md`; Opus só quando indicado abaixo)

**AÇÃO NECESSÁRIA DO NILTON ANTES DE CONTINUAR:** testar manualmente os 7 módulos novos desta
sessão (lista de telas acima: `/jornadas`, `/assinaturas`, `/capacitacao`,
`/avaliacao-desempenho`, `/dependentes`, `/beneficiarios`, `/lgpd`) e reportar qualquer ajuste
de UX/comportamento necessário — mesmo padrão de teste guiado já usado nos módulos R43+
anteriores. Só depois disso retomar a construção do restante do backlog (Milestone #3 tem
12 issues abertas: R24, R26, R31, R32, R33, R34, R36→ok fechado, R38, R39, R40, R41, R42 —
conferir com `gh`/API o estado exato antes de escolher o próximo).

**Prompt de partida (depois do teste manual do Nilton):** "Leia CLAUDE.md, STATUS.md e
docs/PADRAO-VERTICAL.md. Continue pelo PRÓXIMA SESSÃO do STATUS.md."

---

## 📅 Data: 2026-07-26 (histórico — sessão anterior)

**✅ Supabase CLI vinculada ao projeto real (`fpbnixbasqnvjxinntfj`) — migrações agora são
auto-aplicáveis.** As 6 migrações do sprint Altos (0012–0017, criadas numa sessão anterior mas
nunca rodadas no banco real) mais a nova do R48 (0018) foram aplicadas via
`.bin\supabase.exe db push --yes` (binário baixado manualmente, gitignored — ver
`SETUP.md`/README se precisar reinstalar numa máquina nova). O token fica no registro do
Windows (`SUPABASE_ACCESS_TOKEN`, setado via `setx` pelo Nilton) — o ambiente do Claude Code
não herda `setx` automaticamente, então cada sessão nova precisa ler o valor do registro antes
de rodar o CLI:
```powershell
$env:SUPABASE_ACCESS_TOKEN = [Environment]::GetEnvironmentVariable('SUPABASE_ACCESS_TOKEN','User')
& ".\.bin\supabase.exe" db push --yes
```
**Bug real encontrado e corrigido nesta sessão:** o Nilton testou `/licitacao` (R43, mergeado
na sessão anterior) e bateu em `"Could not find the table 'sistema_licitacao.licitacao'"` — as
migrações 0012–0017 nunca tinham sido aplicadas no banco real (só escritas/commitadas). Corrigido
aplicando todas via CLI; confirmado com `supabase migration list` (local == remote nas 18).

**✅ R48 — Portal de autoatendimento (self-service) do colaborador/gestor MERGEADO em `main`**
(PR #77, squash, fecha #64): segundo módulo do escopo ampliado. Colaborador registra solicitação
(férias, declaração de vínculo, alteração de dados, outro); gestor decide. Regra central —
**segregação de funções aplicada no código** (`avaliarDecisao` em `api/src/autoatendimento/motor.ts`):
quem solicitou nunca pode decidir a própria solicitação; toda rejeição exige justificativa;
decisão bloqueada não persiste (mesmo padrão de "bloqueio" do R17/R43). Migração `0018`, tela
`/autoatendimento`, 6 testes novos (119 no total no repo). Validado ponta a ponta com `curl`
contra o banco real: bloqueio de auto-aprovação, bloqueio de rejeição sem justificativa,
aprovação por decisor diferente, bloqueio de redecisão.

**✅ 2 correções de UX no R43 (PR #76, squash), reportadas pelo Nilton ao testar no navegador:**
- Cadastro de itens da licitação usava um `<textarea>` com formato `descricao;quantidade;valor`
  (fonte de erro de digitação) — trocado por linhas de `<Input>` dedicadas com
  adicionar/remover item (`web/app/licitacao/page.tsx`).
- Sidebar (`app-sidebar.tsx`): rótulos longos quebravam linha e sobrepunham o item seguinte —
  corrigido com `truncate`; módulos reagrupados por setor (Geral, Folha e recursos humanos,
  Orçamento e financeiro, Contabilidade e integrações, Escopo ampliado) em vez de uma lista
  única de 14 itens.

**✅ R50 — Motor de workflow/BPM genérico e reutilizável entre módulos MERGEADO em `main`**
(PR #78, squash, fecha #66): terceiro módulo do escopo ampliado. Hoje cada bloqueio de
aprovação (R07, R17, R20, R22) é uma regra própria isolada no seu módulo — este motor é
genérico: uma **definição de fluxo** (etapas em ordem, papel livre por etapa, ex.: "Gestor
imediato" → "Financeiro" → "Diretoria") pode ser **instanciada contra qualquer entidade de
qualquer módulo** (`entidadeTipo`/`entidadeId`, mesma referência genérica já usada no
`audit_log`). Regra central aplicada no código (`avaliarAvanco` em
`api/src/workflow/motor.ts`): aprovar avança para a próxima etapa (ou conclui, na última);
**rejeitar sempre encerra o fluxo inteiro** e exige justificativa. Migração `0019` aplicada no
Supabase real via CLI, validada ponta a ponta com `curl` (7 cenários: bloqueio de rejeição sem
justificativa, avanço sequencial de 3 etapas, rejeição na última etapa ainda encerra REJEITADO,
bloqueio de redecisão após encerrado). Módulo `api/src/workflow/`, tela `/workflow`. 125 testes
no total no repo.

**✅ Correção no formulário do R48 (mesmo PR #78), pedida pelo Nilton ao testar a tela:** "Nova
solicitação" com tipo Férias agora mostra dois campos de data (início/término, com seletor de
calendário nativo do navegador — mesmo padrão já usado em `/esocial`) em vez de um campo de
descrição livre. Os outros tipos continuam com descrição livre.

**⚠️ Nota técnica registrada nesta sessão:** rodar `next build` (produção) na mesma pasta
`web/` onde um `npm run dev` já está ativo corrompe o `.next` (CSS/chunks somem, página volta
sem estilo nenhum) — bug recorrente já visto em sessões anteriores. Se acontecer de novo: matar
o processo na porta 3000 (`Get-NetTCPConnection -LocalPort 3000 | Select OwningProcess` →
`Stop-Process`), apagar `.next`, subir `npm run dev` de novo. **Evitar rodar `next build` numa
pasta com `dev` ativo** — validar produção só quando não há `dev` rodando, ou usar `tsc
--noEmit` + testar a rota no próprio servidor de dev já ativo.

**✅ R51 — Motor de integrações plugável (arquitetura de conector) MERGEADO em `main`**
(PR #79, squash, fecha #67): quarto módulo do escopo ampliado. Hoje eSocial/SIAFEM/banco são
adapters hard-coded dentro de `integrations/` — este motor é genérico: um **conector** é
cadastrado com dado arbitrário (nome, tipo, configuração em JSON) e executado sempre pela
**mesma rota/tela**, independente do tipo. Dois drivers: **SIMULADO** (determinístico via hash
do payload, testável sem I/O) e **HTTP_WEBHOOK** (chamada real via `fetch` ao endpoint
configurado pelo usuário). Adicionar um novo tipo de conector = um novo `case` em
`dispatchExecucao`/`validarConfiguracao`, não uma tela nova. Migração `0020` aplicada no
Supabase real; validado ponta a ponta com `curl`: bloqueio de configuração inválida em ambos os
tipos, determinismo do driver simulado, e webhook real contra `postman-echo.com` (HTTP 200,
payload ecoado). Módulo `api/src/integracoes/`, tela `/integracoes`. 137 testes no total no repo.

**✅ R52 — GRC (governança, riscos e compliance) MERGEADO em `main`** (PR #80, squash, fecha
#68): quinto módulo do escopo ampliado. Une numa só tela peças soltas do backlog: **R21**
(portal do fornecedor — cadastro + envio de NF/CND, habilitação calculada no código a partir da
validade da CND) e **R34** (trilha de auditoria — não precisou tabela nova, `audit_log` já é
gravado por todo módulo desde a fundação; só ganhou uma tela de consulta com filtro por
entidade/entidade_id). **R40/R41** (segregação Homolog×Produção, promoção de config) ficam em
BACKLOG — são decisão de infraestrutura, mesma natureza do R35, já deferido antes. Migração
`0021` aplicada no Supabase real; validado ponta a ponta com `curl` (NF sozinha não habilita,
CND sem validade bloqueia, CND vencida INABILITA, CND válida HABILITA, trilha de auditoria
filtrada retorna os eventos certos). Módulo `api/src/grc/`, tela `/grc`. 142 testes no total.

**⚙️ Modo de operação combinado com o Nilton nesta sessão (26–27/07):** ele autorizou seguir o
backlog do escopo ampliado inteiro sem pausar para escolher módulo a cada vez — construir tudo
que for possível via código (migração → tipos → motor+testes → persistência → rotas → tela →
nav → verificação → commit/PR/merge → aplicar migração no banco real → atualizar STATUS.md), e
só deixar para ele o que exige ação humana de verdade (testar no navegador, decisões de
infraestrutura externa como R35/R40/R41). Isso está em andamento nesta mesma sessão — ver itens
"Tarefa da próxima sessão" para o que ainda falta quando a sessão for retomada.

**✅ R53 — Protocolo e tramitação de processos MERGEADO em `main`** (PR #81, squash, fecha #69):
sexto módulo do escopo ampliado, módulo inteiro novo sem peça equivalente no backlog anterior.
Autuação com numeração `AAAA/NNNNNN` (sequencial calculado em tempo real, nunca hardcoded),
tramitação entre setores (linha do tempo), controle de prazo calculado no código
(`calcularDiasRestantes`/`avaliarStatusPrazo` em `motor.ts`) e busca textual (`ilike`) por
número/assunto/interessado. Migração `0022` aplicada no Supabase real; validado ponta a ponta
com `curl` (numeração sequencial 000001→000002, tramitação registrada, bloqueio de tramitação
após concluído, busca encontrando o processo certo). Módulo `api/src/protocolo/`, tela
`/protocolo`. 149 testes no total no repo.

**✅ R44 — Recrutamento e seleção MERGEADO em `main`** (PR #82, squash, fecha #60): sétimo módulo
do escopo ampliado, fluxo inexistente no backlog anterior. Vaga → inscrição → triagem → seleção
→ admissão, com máquina de estados da candidatura aplicada no código
(`avaliarTransicaoCandidatura` em `motor.ts`, mesmo padrão do R43): pular etapa é bloqueado;
decisões negativas (reprovar/não selecionar) exigem motivo. Migração `0023` aplicada no Supabase
real; validado ponta a ponta com `curl` (bloqueio de pular etapa, bloqueio de decisão negativa
sem motivo, fluxo completo até ADMITIDO, bloqueio de redecisão em estado terminal). Módulo
`api/src/recrutamento/`, tela `/recrutamento`. 158 testes no total no repo.

**✅ R45 — Carreira e mobilidade interna MERGEADO em `main`** (PR #83, squash, fecha #61): oitavo
módulo do escopo ampliado. Planos de carreira (cargo com níveis em ordem, cada um com faixa
salarial e tempo mínimo de permanência), elegibilidade de progressão calculada no código
(`avaliarElegibilidadeProgressao` em `motor.ts`) a partir do tempo real decorrido, mobilidade
(troca de setor) sem mexer em nível/salário. Migração `0024` aplicada no Supabase real;
validado ponta a ponta com `curl` (elegibilidade correta pelo tempo decorrido, progressão
efetiva, bloqueio no último nível, mobilidade independente). Módulo `api/src/carreira/`
(reaproveita `listarEmpregados` do R48), tela `/carreira`. 165 testes no total no repo.

**✅ R46 — Avaliação comportamental (perfil DISC) MERGEADO em `main`** (PR #84, squash, fecha
#62): nono módulo do escopo ampliado. Instrumento forced-choice (6 blocos, cada um com 4
afirmações — uma por letra D/I/S/C — o respondente escolhe a que "mais" e a que "menos" o
descreve). Pontuação e perfil primário calculados a partir das respostas reais
(`calcularPontuacaoDisc`/`determinarPerfilPrimario` em `motor.ts`); "mais" e "menos" não podem
ser a mesma letra no mesmo bloco. Migração `0025` aplicada no Supabase real; validado ponta a
ponta com `curl` (bloqueio de resposta inválida, perfil D calculado corretamente a partir de
respostas fortes em D). Módulo `api/src/disc/` (reaproveita `listarEmpregados` do R48), tela
`/disc`. 173 testes no total no repo.

**✅ R47 — Tipos específicos de benefício MERGEADO em `main`** (PR #85, squash, fecha #63): décimo
módulo do escopo ampliado. Auxílio creche, assistência médica, gestão de estagiários e SST numa
tabela única com tipo discriminado — cada tipo exige campos diferentes, validados no código
(`validarBeneficio` em `motor.ts`); status (ainda não iniciado/ativo/encerrado) calculado ao
vivo pela vigência (`avaliarStatusBeneficio`). Migração `0026` aplicada no Supabase real;
validado ponta a ponta com `curl` (bloqueios de campo obrigatório por tipo, vigência futura,
bloqueio de data fim anterior a início, encerramento efetivo). Módulo `api/src/beneficios/`
(reaproveita `listarEmpregados` do R48), tela `/beneficios`. 182 testes no total no repo.

**🎉 R49 — Dashboards preditivos MERGEADO em `main`** (PR #86, squash, fecha #65): **último
módulo do backlog do escopo ampliado R43+ — os 11 módulos (R43–R53) estão TODOS implementados,
testados ponta a ponta e mergeados.** Regressão linear (mínimos quadrados) sobre série histórica
arbitrária, projeta N períodos futuros e classifica a tendência (crescente/decrescente/estável)
— capacidade genuinamente preditiva, diferente dos dashboards descritivos/tempo real já
existentes (R25/R38). Migração `0027` aplicada no Supabase real; validado ponta a ponta com
`curl` (bloqueio de série curta demais, projeção linear correta continuando a tendência real).
Módulo `api/src/preditivo/`, tela `/preditivo`. **193 testes no total no repo, todos passando.**

**📋 Resumo da sessão de 26–27/07 — escopo ampliado R43+ fechado por completo:**
R48 (portal de autoatendimento), R50 (motor de workflow), R51 (motor de integrações), R52 (GRC),
R53 (protocolo e tramitação), R44 (recrutamento e seleção), R45 (carreira e mobilidade), R46
(avaliação DISC), R47 (benefícios específicos), R49 (dashboards preditivos) — mais os fixes do
R43 (formulário de itens + sidebar) e a Supabase CLI vinculada ao projeto real (migrações agora
auto-aplicáveis, sem paste manual). Todos os 11 módulos do escopo ampliado, incluindo o R43 já
fechado antes, estão em produção. Todo o trabalho seguiu o padrão vertical completo (migração →
tipos → motor+testes → persistência → rotas → tela → nav → verificação → commit/PR/merge →
aplicar migração no banco real → atualizar STATUS.md), sem pausar para escolher módulo a cada
vez, por acordo explícito do Nilton nesta sessão.

**✅ Melhorias de UX no R50 (PR #87, squash), pedidas pelo Nilton ao testar `/workflow` no
navegador:**
- Menu **reorganizado**: o grupo "Escopo ampliado (R43+)" (11 módulos misturados) foi
  redistribuído nas áreas certas — RH (autoatendimento, recrutamento, carreira, DISC,
  benefícios), Compras e contratos (licitação, protocolo), Governança e plataforma (GRC,
  workflow, integrações, preditivo) — mesmo padrão dos grupos já existentes.
- Etapa da definição de fluxo dividida em **nome + aprovador designado** (antes só tinha nome).
- "Tipo de entidade" virou **select fechado** (Contrato/Compra/Férias/Outro) em vez de texto
  livre — evita erro de digitação.
- Formulário de "Iniciar fluxo" ganhou **campos condicionais por tipo**: Compra (valor +
  justificativa), Contrato (valor + data), Férias (data), Outro (descrição) — guardados em
  `detalhes` (jsonb) na instância.
- Instância ganhou `proximoAprovador`, visível direto na tabela sem precisar abrir nada.
- Clicar numa instância abre **detalhe completo com linha do tempo** (etapas decididas/pendente
  atual/futuras, quem decidiu, quando, justificativa).
- Migração `0028` migra as definições de teste já criadas (etapas eram `string[]`, agora são
  `{nome, aprovador}[]`) para não quebrar com dado que o Nilton já tinha cadastrado.

**✅ Segundo round de UX no R50 (PR #88, squash):** o painel de decisão não pede mais o nome de
quem decide — usa `proximoAprovador` (já conhecido) automaticamente, só sobra a justificativa;
Férias e Contrato ganharam início/fim em vez de uma data única (mesmo padrão do R48).

**Tarefa da próxima sessão:** o backlog do escopo ampliado (R43+) está 100% fechado. Próximos
passos possíveis, a combinar com o Nilton:
1. **Fase "Médios, baixos e documentais" (prioridade 3)** — 24 requisitos ainda não iniciados da
   matriz original dos 42 (ver Milestone #3 no GitHub, `POC-PLANO.md`).
2. **Testar visualmente no navegador** os módulos ainda não conferidos pelo Nilton — R50 já foi
   testado e recebeu fixes de UX nesta rodada; faltam R44, R45, R46, R47, R51, R52 e R53
   (validados só via `curl`/testes automatizados até aqui).
3. **Deploy em produção (Vercel)** — pendência antiga, ainda não resolvida (ver nota histórica
   abaixo sobre a variável `API_URL`).
4. **R35 (SSO/OIDC)** e **R40/R41 (segregação de ambiente)** seguem em backlog — dependem de
   infraestrutura externa real, decisão já tomada de adiar.

**✅ Redesenho institucional MERGEADO em `main`** (PR #58, squash, commit `ac39c19`): tokens
ink/brass/sela/alerta em ambos os temas + layout de dashboard (KPIs → tabelas/gráfico →
pendências) aplicados à fundação global e aos 9 módulos (Folha, Férias, Ausências, Conciliação,
SIAFEM, eSocial, Liquidação/R22, Conferência fiscal/R20, Dashboard/R25).

**✅ 5 requisitos "Altos" MERGEADOS em `main` nesta sessão** (todos seguindo `PADRAO-VERTICAL.md`,
todos com testes unitários + `tsc` limpo + `next build` OK, todos com dado arbitrário em vez de
hardcoded — cláusula 5.5):
- **R02** — Certidão de tempo de serviço (PR #70, fecha #9): integra com Ausências (R11) — dias
  INJUSTIFICADA não contam pro tempo de serviço. Tela `/certidao-tempo-servico`.
- **R16** — Cenário orçamentário e rolling forecast (PR #71, fecha #23): domínio novo (Gestão
  Financeira) — centro de custo, orçamento anual, relatório Orçado × Realizado × Previsto.
  Módulo `api/src/orcamento/` novo, tela `/orcamento`.
- **R17** — Bloqueio/reserva orçamentária + workflow (PR #72, fecha #24): consome o R16 —
  solicitação de compra que excede o saldo nasce BLOQUEADA; senão PENDENTE até aprovar/rejeitar.
  Mesma tela `/orcamento`.
- **R19** — Viabilidade econômica de investimento (PR #73, fecha #26): domínio novo, autônomo —
  VPL, TIR (bisseção), Payback simples/descontado. Módulo `api/src/viabilidade/` novo, tela
  `/viabilidade`.
- **R23** — Contrato com reajuste (IPC-FIPE) + alerta de vencimento (PR #74, fecha #30): domínio
  novo (Compras e Contratos) — reajuste por índice, marcos contratuais (timeline), alerta
  parametrizável (limiar de dias). Módulo `api/src/contratos/` novo, tela `/contratos`.
  **136 testes no total no repo, todos passando.**

**⏸️ R35 — SSO/federação SAML/OIDC (Azure AD/Google) fica em BACKLOG por decisão do Nilton
(2026-07-22):** exige infraestrutura externa real de identidade (registrar um app OAuth num
provedor Google Cloud/Azure AD) que ainda não existe — não é algo resolvido só com código.
Retomar quando o Nilton tiver um provedor de teste disponível.

**✅ R43 — Licitação e pregão eletrônico interno MERGEADO em `main`** (PR #75, squash, commit
`1b57072`, fecha a issue #59): primeiro módulo do escopo ampliado. Edital com itens, sessão de
lances (regra: só aceita lance MENOR que o vigente do item — só lances aceitos são gravados),
máquina de estados no código (RASCUNHO → EM_SESSAO → ENCERRADA → HOMOLOGADA → ADJUDICADA), ata
com vencedores e economia gerada. Módulo `api/src/licitacao/` novo, tela `/licitacao`, novo
componente `components/ui/textarea.tsx`. **144 testes no total no repo, todos passando.**
Menu/home ganharam a seção "Escopo ampliado (R43+)", separada visualmente dos 42 originais.

**⚠️ Pendência do Nilton (em andamento, não concluída):** primeiro deploy no Vercel. A API foi
convertida pra função serverless (PR #57) e AMBOS os projetos Vercel já foram criados
(`nexum-erp-publico-api` e `nexum-erp-publico-web`, o erro de import "Could not access the
repository" foi resolvido liberando o repo nas permissões do GitHub App do Vercel na org
`nexumengenharia`). **Ainda quebrado:** o fetch de `/api/*` no projeto web em produção retorna 404
— a causa raiz é a variável de ambiente `API_URL` (SEM prefixo `NEXT_PUBLIC_`, é lida só no
servidor pelo rewrite em `next.config.mjs`) não estar realmente salva com o valor correto no
Vercel (o campo mostrava só o placeholder `https://api.example.com`, nunca foi de fato preenchido
apesar de parecer preenchido na UI — reconferir com atenção, o valor certo é
`https://nexum-erp-publico-api.vercel.app`, sem barra final). Não criar `NEXT_PUBLIC_API_URL`
nem mudar os `fetch()` do frontend para usar outra variável — o app já usa URLs relativas
(`/api/...`) de propósito, o Next.js rewrite (`next.config.mjs`) já resolve isso corretamente
tanto local quanto em produção, source of truth é só a variável `API_URL` no projeto **web**.
Depois de corrigir o valor, redeploy (sem cache) e testar em aba anônima.

### ✅ Feito em 22/07 — redesenho institucional em TODOS os 9 módulos + tentativa de deploy Vercel
- **Fundação do design system aplicada globalmente** (`globals.css`, `layout.tsx`): paleta
  institucional ink navy `#101C33` + brass `#9A742A` + sela `#1B6B57` + alerta `#A8391F` nos DOIS
  temas (o escuro ganhou a mesma família adaptada pra contraste, não é mais o azul/roxo antigo),
  títulos serifados (Newsreader via `next/font/google`), dados em monoespaçada (`geist/font/mono`,
  zero dependência nova). Como todo componente shadcn consome as variáveis CSS, o app inteiro
  re-pinta automaticamente — os 8 módulos não tocados já herdam as cores/fontes.
- **Todos os 9 módulos reestruturados no layout de dashboard** (novo componente
  `components/bar-compare.tsx`, reutilizado em todos): KPIs no topo → tabela/timeline/gráfico
  lado a lado → card de pendências/ações abaixo. Detalhe por módulo:
  - **Folha** (`folha/page.tsx`): KPIs (competência/bruto/líquido/alterações), "Holerites
    recentes" (tabela clicável, acumula por sessão) + "Trilha salarial" (timeline), "Composição
    do holerite" com gráfico proventos×descontos.
  - **Férias** (`ferias/page.tsx`, R07): KPIs (provisionado/empregados/programadas), "Relatório
    de escala" + gráfico de saldo por empregado.
  - **Ausências** (`ausencias/page.tsx`, R11): KPIs agregados por sessão, "Consultas recentes"
    (clicável) + detalhe com gráfico valor integral×pago.
  - **Conciliação** (`conciliacao/page.tsx`, R18): KPIs com ícones, "Distribuição de confiança"
    (gráfico por faixa alta/média/baixa).
  - **SIAFEM** (`siafem/page.tsx`, R27): KPIs (enviados/aguardando/OK/erro) computados do
    polling já existente.
  - **eSocial** (`esocial/page.tsx`, R03/R15): KPIs (total/enviados/pendentes/rejeitados),
    histórico movido para o topo.
  - **Liquidação integrada** (`r22/page.tsx`, R22): KPIs (empenhado/liquidado/saldo/bens),
    "Empenhos" + "Inventário patrimonial" lado a lado.
  - **Conferência fiscal** (`r20/page.tsx`, R20): KPIs (conferências/OK/divergentes/pendentes),
    relatório movido para o topo.
  - **Dashboard de liquidações** (`r25/page.tsx`, R25): já seguia o padrão; ajustes de
    consistência + novo gráfico liquidado×patrimonial.
  Em todos: **zero mudança de lógica ou chamada de API** — só JSX/estado de apresentação.
- Validado: `tsc --noEmit` limpo em cada módulo, `next build` de produção OK (13 rotas), Folha
  testada no navegador pelo Nilton (2 holerites acumulando, KPIs somando, composição abrindo ao
  clicar). **Os outros 8 módulos ainda não foram testados visualmente pelo Nilton** — fazer isso
  na próxima sessão antes de mergear. **PR #58 — NÃO mergeado**: é mudança de tema em todo o app.
- **Tentativa de primeiro deploy no Vercel** (ver pendência detalhada acima): projetos criados,
  erro de permissão de repositório resolvido, mas o fetch de `/api/*` em produção ainda falha
  por causa do valor da env var `API_URL` no projeto web — não resolvido nesta sessão. Um desvio
  de rota errado (usar `NEXT_PUBLIC_API_URL` direto no fetch do navegador) foi tentado, causou
  problema novo (ignora o rewrite do Next.js, exigiria CORS na API) e foi **revertido** — a
  abordagem correta é manter os `fetch("/api/...")` relativos como estavam e garantir que só a
  variável `API_URL` (server-side) esteja certa.

**⚠️ Reorganização de pastas nesta sessão (21/07):** este sistema saiu da raiz do repo e passou
a morar em `apps/nexum-erp-publico/` (repo agora compartilhado entre sistemas do portfólio Nexum
— ver DECISION-012). Se algum caminho antigo (`apps/api`, `apps/web` na raiz) aparecer em
memória/cache de sessão anterior, ignore — a estrutura nova é a que está documentada no
`CLAUDE.md` deste arquivo. **Pendência manual do Nilton:** atualizar o "Root Directory" do
projeto Vercel de `apps/web` para `apps/nexum-erp-publico/web` (não automatizável, é config do
dashboard).

### ✅ Feito em 21/07 — reorganização de pastas + escopo ampliado + convenção de rastreio
- **Escopo ampliado (R43+):** leitura completa do edital + comparação com 2 editais parecidos
  revelou 11 módulos que nenhum dos 42 requisitos cobre (licitação/pregão interno, RH ampliado,
  benefícios específicos, self-service, BI preditivo, motor de workflow genérico, motor de
  integrações plugável, GRC dedicado, protocolo/tramitação). Consolidado em `POC-PLANO.md`
  seção 9 e `DECISIONS.md` DECISION-011 — entra como backlog novo (R43+), sem renumerar os 42.
- **DECISION-012:** por enquanto GitHub, Vercel e Supabase são compartilhados entre TODOS os
  sistemas do portfólio Nexum (não só o banco, como DECISION-010 previa) — revisado
  explicitamente porque o repositório passou a hospedar múltiplos sistemas de fato.
- **Reorganização física:** `apps/api`, `apps/web`, `integrations/`, `supabase/`, `docs/`,
  `scripts/` e toda a documentação solta da raiz (CLAUDE.md, CONVENTIONS.md, CRONOGRAMA.md,
  DECISIONS.md, ISSUES-POC.md, MANUAL-EQUIPE.md, POC-PLANO.md, SETUP.md, STATUS.md, os 2
  protótipos `.html`) foram movidos via `git mv` (histórico preservado) para dentro de
  `apps/nexum-erp-publico/`. Raiz do repo ficou só com `.claude/`, `.github/`, `packages/types/`,
  `package.json` e um `README.md`-índice novo. `src/backend`/`src/frontend` (vazios, lixo do
  pré-pivô) foram apagados.
- **Zero import de código quebrado** — confirmado por exploração prévia que nenhum import é
  relativo entre `apps/api`↔`apps/web`↔`integrations`↔`supabase` (tudo via `@gestao/*` resolvido
  por npm workspaces). Só precisou atualizar o `workspaces` do `package.json` raiz
  (`apps/*/api`, `apps/*/web`, `apps/*/integrations`, `packages/*` — já genérico pro próximo
  sistema seguir o mesmo padrão sem editar a raiz de novo).
- **Validado de ponta a ponta na nova estrutura:** `npm install`, `npm test` (92/92, mesma
  cobertura), `tsc --noEmit` (api e web), `next build` de produção (13 rotas), e os dois `npm
  run dev` (api :3001, web :3000) respondendo 200 em `/folha`, `/ferias`, `/ausencias`, `/r22`.
- **Rastreio automático do board:** criada a label `sistema:nexum-erp-publico` e aplicada nas
  42 issues já existentes (todas, via API em lote). Convenção documentada em `CONVENTIONS.md`
  e `MANUAL-EQUIPE.md`: sempre referenciar `#NN` em commits/PRs — GitHub já linka sozinho,
  nenhuma automação nova precisou ser construída.

### ✅ Feito em 20/07 — R25 (drill-down em dashboard, indicador macro até a NF)
- **Reaproveitou o modelo de dados do R22** (`empenho`, `nota_fiscal`, `liquidacao`,
  `lancamento_contabil`, `partida_contabil`, `bem_patrimonial`) — nenhuma tabela nova, só
  agregação. É o único módulo do sistema com "NF" de verdade, então virou a base natural do R25.
- `calcularIndicadores()` (função pura, testada) em `apps/api/src/r22/motor.ts` — soma valores e
  conta itens a partir da lista de liquidações já montada.
- `listarLiquidacoes()` em `apps/api/src/r22/persistencia.ts` — join manual (sem sintaxe de embed
  do PostgREST, nunca usada neste projeto): busca `liquidacao` por tenant, depois em paralelo
  `nota_fiscal`/`empenho`/`lancamento_contabil`/`bem_patrimonial`/`conta_contabil` via `.in(...)`,
  mais uma busca de `partida_contabil`, tudo unido em memória via `Map`. Rota nova
  `GET /api/r22/liquidacoes`.
- Página nova `/r25`: 4 cards de indicador (calculados no backend, sem recálculo no cliente a cada
  clique — evidência de "sem perda de performance") + tabela de liquidações; clicar numa linha abre
  um `Sheet` com o drill-down completo (NF → empenho → lançamento contábil D/C → bem patrimonial),
  sem reload de página. Link adicionado ao menu lateral (`app-sidebar.tsx`, esquecido na primeira
  versão) e ao dashboard inicial.
- **Achado durante a verificação:** `/r25` deu HTTP 500 no primeiro teste — não era bug no código
  novo, e sim cache `.next` corrompido (misturado entre `next build` de produção e `next dev`) +
  um processo Node da sessão anterior ainda preso na porta 3000. Resolvido limpando `.next` e
  matando o processo travado antes de subir o servidor de novo.
- Validado de ponta a ponta: `npm test` 65/65, `tsc --noEmit` limpo (api+web), `next build` de
  produção limpo (rota `/r25` gerada, 6.37 kB), API testada contra dado real do Supabase via curl,
  e verificação visual no navegador (indicadores corretos + clique na linha abrindo o drill-down
  certo). PR #50 squash-merged em `main`; Issue #49 fechada.

### ✅ Feito em 19/07 (parte 2) — S-1000 implementado, R03/R15 fechados com envio real confirmado
- **Causa raiz do bloqueio anterior confirmada e resolvida:** o eSocial exige que o evento
  **S-1000 (informações do empregador)** seja o primeiro aceito por CNPJ em cada ambiente
  (inclusive homologação/Produção Restrita, que é isolada — mesmo empresas ativas no eSocial real
  de produção "começam vazias" lá). Implementado `gerarXmlS1000` em `integrations/esocial/xml.ts`
  (classTrib, indCoop/indConstr/indDesFolha/indOptRegEletron com defaults, idePeriodo/iniValid),
  dispatch em `ESocialHomologAdapter.gerarXml`, `grupo` do lote agora inferido dinamicamente
  (1 = eventos de tabela como S-1000, 2 = não periódicos como S-2220/S-2300).
- **Bug real corrigido no formato do `Id` do evento:** a primeira tentativa usou só a **raiz do
  CNPJ** (8 dígitos + zeros) seguindo uma fonte de terceiros — o servidor real rejeitava com
  `609 Código inválido`. Testando as duas variantes lado a lado contra o servidor, confirmado que
  o correto é o **CNPJ completo (14 dígitos)**, igual aos campos `<nrInsc>` do resto do XML.
  `gerarIdEvento` corrigido; documentado no código pra não repetir o erro.
- **Bug real corrigido na detecção de sucesso do envio:** o código só checava o HTTP status
  (sempre 200, mesmo em rejeição de negócio) — o eSocial retorna o resultado de verdade no
  `cdResposta` dentro do corpo (`201` = aceito, outros = rejeitado com `descResposta`/
  `ocorrencias` explicando o motivo). Nova função `interpretarRetorno` em `homolog.ts` corrige isso
  e melhora a mensagem de erro (junta as ocorrências específicas em vez de devolver XML cru).
- **Resultado: os 3 eventos enviados de verdade e aceitos pelo eSocial real**, com protocolos
  reais (`cdResposta 201`, "Lote Recebido com Sucesso"):
  - S-1000: protocolo `1.2.202607.0000000000218313809`
  - S-2220 (R03): protocolo `1.2.202607.0000000000218313773`
  - S-2300 (R15): protocolo `1.2.202607.0000000000218313780`
  Todos persistidos no Supabase (`evento_esocial` + `audit_log`), visíveis na "tela de envios"
  (`/esocial`) — evidência exigida pelo requisito, confirmada com dado real, não simulado.
- Migração `0007_esocial_s1000.sql` amplia o `check` de `tipo` em `evento_esocial` pra aceitar
  `S-1000` (nova migração, não editou a `0006` já rodada em produção — convenção do projeto).
- Tela `/esocial` ganhou a aba "S-1000 — Empregador (pré-requisito)"; rota aceita os 3 tipos.
- `tsc --noEmit` limpo, `npm test` 63/63 (16 no `xml.test.ts`, incluindo 5 novos do S-1000),
  `next build` de produção sem erros.

### ✅ Feito em 19/07 (parte 1) — migrações rodadas no Supabase real + transporte eSocial corrigido contra o servidor de verdade
- **Schema `sistema_licitacao` provisionado**: as 7 migrações (`0000` a `0006`) rodadas com
  sucesso no Supabase real, schema exposto em Project Settings → API → Data API, tenant criado.
  Persistência confirmada via `/api/folha/calcular` retornando `persistido: true`.
- **Certificado real (e-CNPJ A1) configurado e testado.** Achado: senha do certificado continha
  `#`, que em arquivos `.env` inicia comentário — a senha estava sendo truncada silenciosamente.
  Corrigido colocando o valor entre aspas em `.env.local`.
- **Bug real corrigido em `integrations/esocial/homolog.ts`: transporte TLS trocado de
  `pfx`/`passphrase` para `key`/`cert` (PEM extraído via node-forge).** O parser PKCS#12 nativo do
  Node (OpenSSL 3) rejeita certificados ICP-Brasil com criptografia legada com
  `ERR_CRYPTO_UNSUPPORTED_OPERATION: Unsupported PKCS12 PFX data` — confirmado com o certificado
  real desta sessão. `node-forge` (usado pra assinatura) não tem essa limitação; reaproveitado
  também pro transporte.
- **Envelope SOAP corrigido contra o WSDL real** (baixado direto do servidor de homologação com
  `?singleWsdl`, usando o certificado — só assim é possível acessá-lo): `Content-Type: text/xml`
  + header `SOAPAction` (não `application/soap+xml`, que dá HTTP 415); `<loteEventos>` recebe o
  XML do lote **direto** (`xs:any`), sem nenhum wrapper de string (fontes de terceiros mencionando
  um elemento `Msg` estavam desatualizadas/erradas pra esta versão do serviço); `envioLoteEventos`
  precisa do atributo `grupo="2"` (eventos não periódicos) e do elemento `<ideTransmissor>` antes
  de `<eventos>`; o XML de cada evento não pode ter seu próprio prólogo `<?xml ...?>` quando
  aninhado dentro de `<evento Id="...">` (gera `XmlException`).
- **Formato do `Id` do evento**: `ID` + tpInsc(1) + nrInsc(14) + `AAAAMMDDHHmmss`(14) + sequencial
  numérico de 5 dígitos — total 36 caracteres. Corrigido em duas etapas nesta sessão: primeiro o
  sequencial (era hex de 6, não numérico de 5) e a estrutura geral; o valor certo de `nrInsc`
  (CNPJ completo, não a raiz) só foi confirmado depois, testando contra o servidor — ver a seção
  "parte 2" acima com o resultado final.
- **Nesta etapa:** autenticação TLS mútua com o certificado real passou a **funcionar** (deixou de
  ser erro de conexão/certificado) e a estrutura do XML/SOAP passou a ser **aceita pelo schema**
  (HTTP 200, sem mais erros de formato) — mas o envio ainda era rejeitado por negócio
  (`cdResposta 401/609`), porque faltava o S-1000 e o `Id` ainda usava a raiz do CNPJ. Ambos
  resolvidos na "parte 2" (acima).

### ✅ Feito em 18/07 (noite) — consolidação: R22 + eSocial + design system + schema num `main` só
Três frentes desenvolvidas em paralelo em branches separadas (uma sessão de UI/design, outra de
domínio) precisaram ser reconciliadas manualmente porque cada uma só via uma fatia do trabalho:

- **R22** (branch `feat/R22-liquidacao-integrada`, PR #1) trazia a liquidação integrada E a
  migração do Supabase para schema dedicado (`sistema_licitacao` — ver DECISION-010), mas não
  tinha nem o eSocial nem o design system novo.
- **R03/R15 eSocial** (branch `feat/R03-R15-esocial`, PR #2) foi incorporado ao design system sem
  querer (a branch de UI nasceu em cima dela) — o squash merge do PR #3 já trouxe todo o código
  do eSocial para `main`. PR #2 fechado sem merge (redundante, teria revertido o design system).
- **Design system** (branch `feat/design-system-ui`, PR #3) — mergeado primeiro via squash,
  trazendo Tailwind+shadcn/ui, sidebar, tema claro/escuro e as 4 telas redesenhadas, mais
  (sem querer) todo o backend do eSocial.
- **Reconciliação do R22** (branch `integrar-r22`, merge manual): 4 conflitos reais (`STATUS.md`,
  `apps/api/src/index.ts` — precisava montar as duas rotas `/api/esocial` e `/api/r22`,
  `apps/web/app/layout.tsx` — manteve a versão nova com sidebar, `docs/CONTAS.md`). Resto
  (`DECISIONS.md`, `packages/types`, migrações 0001-0004, `.env.example`) mesclou automático. Fez
  ainda: adicionou `/r22` na sidebar (`app-sidebar.tsx`) e no dashboard (`app/page.tsx`), e propagou
  `set search_path = sistema_licitacao, public, extensions;` pra `0006_esocial.sql` (as migrações
  0001-0005 já tinham essa linha da sessão paralela).
- **`apps/api/src/db/supabaseAdmin.ts`** agora lê `SUPABASE_SCHEMA` e aplica via
  `db: { schema }` no client — transparente para todos os módulos (folha, conciliação, SIAFEM,
  eSocial, R22), nenhum precisou de código extra pra herdar o schema.
- Validado depois do merge: `tsc --noEmit` limpo, `npm test` completo (30 das verticais originais
  + 10 do R22 + 18 do eSocial = 58 testes), `next build` de produção sem erros.

### ✅ Feito em 18/07 (tarde) — R22 e R03/R15 implementados (detalhe técnico)
- **R22 — primeiro RPC de negócio do projeto** (DECISION-009): `supabase/migrations/0005_contabil_patrimonio.sql`
  cria 7 tabelas (`empenho`, `nota_fiscal`, `conta_contabil`, `liquidacao`, `lancamento_contabil`,
  `partida_contabil`, `bem_patrimonial`) + a função `liquidar_nota_fiscal(p_tenant_id, p_nota_fiscal_id)`,
  que executa baixa de empenho + lançamento contábil (partida dobrada D/C) + incorporação
  patrimonial **numa única transação Postgres** — inserts sequenciais via supabase-js (o padrão das
  outras verticais) não bastam porque o PostgREST não abre transação multi-tabela. Atomicidade
  testada de verdade: NF de R$ 6.000 contra empenho com saldo de R$ 5.000 → 422
  `SALDO_INSUFICIENTE`, nada gravado; NF de R$ 4.500 dentro do saldo → os 3 efeitos gravaram juntos.
- **R03/R15 — adapter eSocial completo** em `integrations/esocial/`: `xml.ts` (gera XML dos eventos
  S-2220/S-2300), `assinatura.ts` (extrai chave+certificado de `.pfx` via `node-forge`, assina
  XMLDSig via `xml-crypto` — pipeline validado com certificado de TESTE autoassinado, nunca o
  real), `homolog.ts` (`ESocialHomologAdapter` — TLS mútuo com o certificado; `gerarXml()` funciona
  mesmo sem certificado configurado, `enviar()`/`consultarStatus()` exigem). Confirmado com o
  usuário: a empresa **já tem** o e-CNPJ A1 — falta só a etapa supervisionada de envio real.
- Planejamento em Opus (`/model opusplan`), execução em Sonnet pros dois, conforme
  `docs/PADRAO-VERTICAL.md` pede pros requisitos de desenho novo.

### ✅ Feito em 18/07 (manhã) — R01/R05, R18, R27 confirmados de ponta a ponta (fecha os 3)
- **Causa raiz encontrada e corrigida:** a API nunca carregava `apps/api/.env.local` — faltava
  `dotenv`/`--env-file` no script `dev`. Por isso `persistido` sempre voltava `false` mesmo com
  as chaves certas no arquivo, desde 15/07. Fix em `apps/api/package.json`: script `dev` agora é
  `tsx watch --env-file-if-exists=.env.local src/index.ts` (flag nativa do Node 20.12+/22+, não
  quebra em máquina sem o arquivo, ex. a do sócio antes de criar o `.env.local` dele).
- **Confirmado rodando de verdade** (não só escrito): `tsc --noEmit` limpo nos dois projetos
  (`apps/api`, `apps/web`); `npm test` 30/30; as 3 rotas testadas via `curl` com dado arbitrário
  (`/api/folha/calcular`, `/api/conciliacao/importar` com OFX de teste, `/api/siafem/liquidacoes`)
  devolvendo `persistido: true`. `npm run dev` sobe api (3001) e web (3000); telas `/folha`,
  `/conciliacao`, `/siafem` responderam 200.
- **Nota:** `npm run dev` na raiz (`npm run dev --workspaces --if-present`) **não funciona** —
  roda os workspaces em série e o `api` (processo longo, `tsx watch`) nunca deixa o `web` subir.
  Rodar os dois separados: `npm run dev` dentro de `apps/api` e de `apps/web` (dois terminais).
- **Resolvido também:** autenticação do `git` no terminal estava quebrada (`credential.helper`
  global apontava pra `manager-core`, mas o binário instalado é `git-credential-manager.exe` →
  helper certo é `manager`). Corrigido com `git config --global credential.helper manager` +
  login via `git-credential-manager.exe github login` (conta **Nexum**, fluxo OAuth no navegador).
  Terminal e Claude Code agora fazem fetch/pull/push sem depender do GitHub Desktop.

**⚠️ Nota sobre `npm install`/`npm test`/`tsc --noEmit` no Claude Code:** em 15/07 falhava sempre no
chat com `ENOTEMPTY`/`Operation not permitted` (ambiente com mount de rede que não suporta
rename/delete em `node_modules`). Em 18/07, rodando via Claude Code **desktop/CLI local** (não mais
o chat web), os três comandos funcionaram direto sem problema — parece ser específico do ambiente
de mount de rede do chat web, não do projeto. Se voltar a falhar, comparar o ambiente antes de
assumir que é bug do projeto.

**⚠️ SEGURANÇA — já aconteceu uma vez, checar sempre:** `apps/api/.env.example` é rastreado pelo
git (não é `.env.local`). Em 15/07 a service_role key real foi colada ali por engano — corrigido
antes de qualquer commit (confirmado via `git show HEAD:...` que o arquivo nunca foi versionado).
Sempre conferir que só `.env.local` tem valor real antes de qualquer `git add`/commit.

**Tarefa da próxima sessão (Sonnet):** falta muito pouco pra fechar R01/R05, R18 e R27 de ponta a
ponta:
1. Conferir o resultado de `npx tsc --noEmit --project apps/api` e `--project apps/web` — foram
   rodados em 15/07 mas o resultado não foi compartilhado/confirmado. Se vier limpo, ótimo; se der
   erro, corrigir antes de seguir.
2. `npm run dev` (sobe api + web) e testar as 3 telas no navegador — `/folha`, `/conciliacao`,
   `/siafem`: fazer 1 ação em cada (calcular holerite, importar um OFX, enviar uma liquidação) e
   conferir se o banner fica **verde** ("gravado no Supabase"). Se ficar laranja, a mensagem do
   banner diz o motivo — resolver antes de considerar a vertical fechada. **Isso ainda não foi
   feito** — é o único passo que falta pra validação de ponta a ponta de verdade.
3. Se passar, os 3 críticos com trabalho feito (R01/R05, R18, R27) estão fechados. Falta ainda:
   **R03/R15 (eSocial, bloqueado no e-CNPJ A1)** e **R22 (transação integrada)** — nenhum dos dois
   foi iniciado.
4. Depois: Auth/perfis FULL/LIMITED/VIEWER (R32/R33) — as 3 verticais usam "tenant único"
   provisório (primeira linha da tabela `tenant`) até a Auth existir; débito técnico documentado
   em `apps/api/src/db/supabaseAdmin.ts`.
5. Menor prioridade: `npm audit` reportou 7 vulnerabilidades (1 crítica, 2 altas, 4 moderadas) nas
   dependências — avaliar antes de rodar `npm audit fix --force` (pode quebrar breaking changes).

**O que ESTÁ confirmado rodando de verdade em 15/07 (não só escrito):**
- As 4 migrações (`0001`, `0002`, `0003`, `0004_siafem.sql`) rodaram sem erro no projeto
  `GestaoSaaS` (org `nexumengenharia`, ref `fpbnixbasqnvjxinntfj`) — schema completo criado.
- Tenant `'Nexum - PoC'` criado (id `5682c0b5-7a28-43fc-bea6-26f5b798a65d`).
- `apps/api/.env.local` criado com `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` reais.
- `npm install` rodou limpo no terminal local (170 pacotes).
- **`npm test` rodou limpo: 30/30 testes passaram** (`folha.test.ts` 16, `banco.test.ts` 9,
  `siafem.test.ts` 5) — confirma que a lógica de cálculo/parsing das 3 verticais está correta.
- **Ainda não confirmado:** resultado dos dois `tsc --noEmit`, e o teste de ponta a ponta pelo
  navegador (banner verde nas 3 telas + linha nova no Table Editor do Supabase).

**Sessões com Opus (só estas):** eSocial R03/R15 (quando o e-CNPJ A1 chegar), R22 (transação integrada). *(Motor de folha R01/R05: FEITO em 11/07. Tela + persistência R01/R05: FEITO em 14/07. Persistência R18 e R27: FEITO em 15/07.)*

---

### ✅ Feito em 15/07
- **R18 (conciliação OFX) — persistência adicionada**, mesmo padrão best-effort da folha:
  `apps/api/src/conciliacao/persistencia.ts` novo (grava `extrato_importado`, `lancamento_bancario`
  1 linha por lançamento, e `audit_log`); rota `POST /api/conciliacao/importar` agora chama isso e
  devolve `persistido`/`avisoPersistencia`; tela `apps/web/app/conciliacao/page.tsx` ganhou o mesmo
  banner verde/laranja de status de persistência da tela `/folha`, e o nome do arquivo passa a ir
  na query string (`?nomeArquivo=...`) pra ficar registrado no `extrato_importado`.
- **R27 (SIAFEM) — persistência adicionada**, incluindo migração nova (`0004_siafem.sql`, tabela
  `liquidacao_siafem` com tenant_id+RLS+trigger — **ainda não rodada no Supabase real**, só
  escrita). `apps/api/src/siafem/persistencia.ts` novo: `persistirEnvioSiafem` grava no envio
  (`POST /liquidacoes`, insert + audit_log CREATE); `persistirRetornoSiafem` atualiza quando o
  retorno simulado chega, chamado a cada poll do `GET /monitor` (idempotente e silencioso —
  não pode gerar ruído a cada 2s nem travar o monitor). Tela `/siafem` ganhou banner de status
  do último envio (mesmo padrão das outras duas telas).
- **Diagnosticado e documentado** o motivo de `npm install` falhar sempre no sandbox desta sessão
  (mount de rede não suporta rename/delete em `node_modules` — ver regra fixa no topo deste
  arquivo). `package-lock.json` estava corrompido (versão inválida) por causa de tentativas
  anteriores; resetado para `{}` (gitignored, sem risco, será regenerado no próximo `npm install`).
- **Segunda metade da sessão — validação local:** migração `0004_siafem.sql` rodada no Supabase
  real (schema completo agora, 4/4 migrações confirmadas). Usuário criou `apps/api/.env.local`
  com as chaves reais — só que colou a `SUPABASE_SERVICE_ROLE_KEY` no `.env.example` por engano
  primeiro (esse arquivo é versionado pelo git); corrigido antes de qualquer commit, sem vazamento
  (ver aviso de segurança no topo do arquivo). `npm install` rodou limpo no terminal local (170
  pacotes) — confirma que o problema de `npm install` das sessões anteriores era só do sandbox de
  chat, não do projeto. **`npm test`: 30/30 passaram.**
- **Ainda não confirmado:** resultado do `tsc --noEmit` (rodado, resultado não compartilhado) e o
  teste de ponta a ponta pelo navegador (as 3 telas com banner verde). Ver PRÓXIMA SESSÃO acima —
  é o único passo que falta pra fechar R01/R05, R18 e R27 de verdade.

### ✅ Feito em 14/07
- **R01/R05 (vertical fechada, pendente validação local):** tela `apps/web/app/folha/page.tsx`
  (form de empregado + upload de ponto + tabela de verbas explicadas + inconsistências R05, no
  padrão visual de `/conciliacao`); `Holerite`/`Verba`/`Empregado` subiram para `packages/types`
  (contrato compartilhado, como o próprio código já apontava); `apps/api/src/folha/persistencia.ts`
  novo — grava `empregado` (upsert), `holerite`, `verba_holerite` e `audit_log` via Supabase
  (client em `apps/api/src/db/supabaseAdmin.ts`), **best-effort**: se o Supabase não estiver
  configurado ou a gravação falhar, a rota `POST /api/folha/calcular` ainda devolve o holerite
  calculado, com `persistido: boolean` + `avisoPersistencia` na resposta. Nav do `apps/web`
  ganhou o link `/folha`. `apps/api/.env.example` criado (sem chaves reais).
- **Também em 14/07 (segunda parte da sessão):** as 3 migrações rodaram com sucesso no Supabase
  real (projeto `GestaoSaaS`, ref `fpbnixbasqnvjxinntfj`) — schema criado e confirmado por captura
  de tela. Decisão **DECISION-008**: 1 projeto Supabase único (não homolog+prod) enquanto for
  produto de carteira sem Comissão avaliando — revisar quando houver edital novo em disputa.
- **Ainda não validado:** `npm install`/`npm test`/`tsc --noEmit` (sandbox sem permissão de escrita
  no `node_modules` da pasta montada), se existe um `tenant` cadastrado, e `.env.local` do
  `apps/api` (usuário confirmou que ainda não criou). Ver checklist da PRÓXIMA SESSÃO acima —
  são os 3 itens que faltam pra fechar R01/R05 de ponta a ponta.

### ✅ Feito em 11/07
- **R01/R05 (motor de folha) — lógica FUNCIONANDO e verificada (17 checagens):** parser de ponto que **trata erros propositais** (marcação ímpar, saída<entrada, horário/data inválidos, dia sem marcação) sem quebrar (R05); regras de **CCT/ACT parametrizáveis** + tabelas INSS/IRRF em `folha/regras.ts` (R01); motor `folha/motor.ts` que gera o holerite com **cada verba explicada** (campo `regra`); rota `POST /api/folha/calcular`; migração `0003_folha.sql`; testes `folha/folha.test.ts`.
- Pendente para fechar a vertical: **tela web `/folha` + persistência no Supabase** (próxima sessão, Sonnet).

### ✅ Feito em 09/07
- Fundação do repo corrigida (package.json/workspaces, CLAUDE.md, SETUP.md, docs obsoletos → `docs/arquivo/`, CI + template de PR, bug do `setup-github.sh`)
- **R18 (spike) FUNCIONANDO:** parser OFX + categorização explicável + API + tela `/conciliacao` + migração 0002
- **R27 (spike) FUNCIONANDO:** simulador SIAFEM determinístico + API + tela `/siafem` (monitor envio/retorno) — 14 testes no total
- Edital anexado (`docs/edital/`) + DECISION-007 (infra pós-PoC: Supabase Pro → Team/Enterprise)
- `docs/PADRAO-VERTICAL.md`: receita para implementar os demais requisitos (referências R18/R27)
- `docs/CONTAS.md`: inventário de contas (senhas → Bitwarden, nunca no repo)

### ⏭️ Próximo imediato
1. Push para o GitHub (GitHub Desktop) + rodar `bash scripts/setup-github.sh` (criar as 42 issues/milestones)
2. Verificar/comprar **e-CNPJ A1 (ICP-Brasil)** — bloqueador do eSocial (R03/R15)
3. ~~Criar 2 projetos Supabase (homolog + prod)~~ — revisto: 1 projeto único (`GestaoSaaS`, ref
   `fpbnixbasqnvjxinntfj`), ver DECISION-008. ~~Rodar `0001_fundacao.sql`~~ **FEITO em 14/07** —
   as 3 migrações (0001/0002/0003) rodaram sem erro. Falta confirmar/criar o `tenant` (ver PRÓXIMA SESSÃO).
4. Persistência R18/R27 no Supabase + Auth/perfis (R32/R33)
5. Coletar certificados ISO/SOC2 dos provedores (R42 — 30 min)


**Fase:** 🔄 **PIVÔ (10/07/2026):** desclassificados da disputa SPPREV. O sistema vira **produto de carteira da Nexum**
para futuros editais do mesmo objeto. Matriz R01–R42 permanece como backlog; sem prazo externo.
A metodologia deste projeto foi extraída para a skill `metodo-nexum` (usar em novos editais).

### 🟡 EM ANDAMENTO (Semana 1)
- Scaffold da stack (Supabase + Node/TS + React/Vercel)
- Spikes de viabilidade dos críticos: R01/R05 (folha), R03/R15 (eSocial), R18 (OFX), R22 (empenho/contábil), R27 (SIAFEM)

### ✅ CONCLUÍDO
- Estudo do edital + Matriz de Requisitos (42 itens)
- `POC-PLANO.md`, DECISIONS-005 (stack) e -006 (coordenação)

### 🔴 BLOQUEADORES / RISCOS
- Escopo × prazo: 42 requisitos all-or-nothing em 4 semanas. Decisão go/no-go ao fim da Semana 1.

---

## 📋 Divisão macro
- **Nilton (solo):** todo o backlog R01–R42. Sem sócio no projeto — ver DECISIONS.md.

---

**Última atualização:** 2026-08-02
