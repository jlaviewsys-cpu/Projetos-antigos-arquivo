# 📐 CONVENTIONS.md — Regras que os DOIS devs (e os dois Claude Code) seguem

> Objetivo: as duas sessões Claude Code construírem no mesmo padrão, para as metades encaixarem.
> Se está em dúvida sobre "como fazer", a resposta está aqui.

## Estrutura do repositório
```
gestao-saas/
├── apps/
│   ├── web/          # Next.js + React (Vercel). UI, dashboards, portais.
│   └── api/          # Node.js + TypeScript. Lógica pesada: folha, cálculos, orquestração.
├── packages/
│   ├── types/        # Tipos compartilhados (contratos). Importar daqui, nunca redefinir.
│   └── config/       # Config/env compartilhada.
├── integrations/     # Adapters de sistemas externos (eSocial, SIAFEM, banco/OFX).
├── supabase/
│   └── migrations/   # Schema versionado. 0001_fundacao.sql é a base.
└── .github/          # Templates de issue, workflow de CI.
```

## Banco (Supabase / Postgres) — regras NX-1 R1, R4, R5, R6, R10
> Padrão completo em `NX-1-estrategia-duas-fases.md` (raiz). O objetivo é o banco continuar
> igual quando sair do Supabase na Fase 2.

- **Schema só muda por migration versionada** em `supabase/migrations`, numerada e commitada.
  Nunca pelo painel do Supabase — senão o banco deixa de ser reproduzível (R1).
- Toda tabela de negócio nasce com o bloco padrão (R4):
  ```sql
  id             uuid primary key default uuid_generate_v4(),
  tenant_id      uuid not null references tenant (id),
  criado_em      timestamptz not null default now(),
  criado_por     uuid references usuario (id),
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid references usuario (id),
  excluido_em    timestamptz            -- exclusão lógica; NUNCA DELETE
  ```
- **Nunca referenciar `auth.users`** — use a tabela `usuario` própria, com `provedor_id` para
  o id do provedor externo. É o único ponto que amarraria o sistema ao login do Supabase (R5).
- **RLS ligada + policy ANTES do merge**, sempre com `app_tenant_id()` —
  **nunca `auth.uid()`**, que não existe fora do Supabase (R6).
- Toda escrita relevante grava em `audit_log` **com ator identificado** — `ator_id` nulo não
  vale como controle em edital (R10).
- **Nunca `DELETE` em tabela de negócio** — marque `excluido_em` e filtre nas consultas.
- Nomes em `snake_case`, em português.

## Backend (api)
- TypeScript strict. Toda rota responde no contrato `ApiResponse<T>` de `packages/types`.
- Lógica de negócio em `services/`; rota só valida entrada e chama service.
- Nada de chamar sistema externo direto — sempre via `integrations/`.

## Frontend (web)
- Consome a API sempre pelo tipo compartilhado. Trata `{ ok, data, error }`.
- Componente sem estado de servidor embutido; dados vêm da API.

## Git / GitHub (DECISION-006)
- 1 requisito da Matriz = 1 Issue (`R01`..`R42`, ou `R43+` do escopo ampliado — ver
  `POC-PLANO.md` seção 9), com dono.
- Toda Issue deste sistema leva a label **`sistema:nexum-erp-publico`** (repo compartilhado
  com outros sistemas do portfólio Nexum, ver DECISION-012 — nunca remover essa label).
- Branch por requisito: `feat/R05-folha-holerite`, `fix/R18-ofx-parser`.
- **PR obrigatório** (self-review, solo dev — peça ao Claude "revise este diff" antes de mergear). `main` protegida.
- Commit: `tipo(escopo): mensagem` — ex: `feat(folha): motor de cálculo R01`.

## Rastreio automático do board (referenciar a Issue sempre)
O GitHub já faz o linkage automático entre commit/PR/Issue nativamente — não existe automação
nova pra configurar, só a disciplina de **sempre referenciar o número da Issue** (`#NN`) no
commit ou no PR que avança aquela tarefa. Sem essa referência, o board não sabe qual Issue
progrediu:
- **Commit** referenciando `#NN` (ex.: `feat(folha): motor de cálculo R01 (#8)`) → sinaliza
  que a tarefa está em andamento.
- **PR aberto** referenciando `#NN` no título/corpo → tarefa em revisão.
- **Issue fechada** (manualmente, ou automático via `Closes #NN` no PR) → tarefa 100%
  concluída. Mover o card no board pra `Aderente` só depois disso, nunca antes.

## Sincronização com o LicitaHub (`.licitahub/status.json`)
- O LicitaHub lê `.licitahub/status.json` para atualizar automaticamente as abas de Fases &
  marcos, Financeiro, Documentos e Riscos do projeto — sem reporte manual.
- **Exceção à regra de PR obrigatório:** commits que só tocam `.licitahub/status.json` vão
  **direto para `main`**, independente do branch de feature em andamento no momento (decisão
  do Nilton, 2026-07-22) — assim o LicitaHub sempre reflete o estado real, mesmo com PRs de
  código abertos por dias/semanas. Nunca misturar esse commit com mudança de código.
- Atualizar esse arquivo sempre que: uma fase mudar de status, um marco for atingido, um risco
  for identificado/mitigado, ou um documento importante for gerado. `apontamentos`, `riscos` e
  `documentos` são sempre a lista **completa e atual** (substituem o que veio da sincronização
  anterior — nunca mexem no que foi lançado manualmente na tela do LicitaHub).
- Como fazer o commit direto em `main` sem perturbar o branch de trabalho atual: usar um
  `git worktree` temporário apontando para `origin/main`, copiar o `status.json` atualizado
  pra lá, commitar, `git push origin HEAD:main`, remover o worktree. `main` não tem branch
  protection ativa nesta conta (free tier), então o push direto funciona.

## Divisão de donos
- **Nilton (solo)** → todo o backlog R01–R42, uma vertical por vez. Sem sócio no projeto (ver DECISIONS.md).

## Regra anti-divergência (a mais importante)
Antes de criar um tipo, uma rota ou uma tabela que o outro vá usar: **coloque o contrato em
`packages/types` e faça merge disso primeiro.** O outro constrói contra o contrato, não contra o seu código.
