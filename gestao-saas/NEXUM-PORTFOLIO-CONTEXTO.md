# 📎 Contexto Nexum — para anexar em uma sessão de desenvolvimento nova

**Nexum Engenharia e Tecnologia** · Versão 1.0 · 31/07/2026

**O que é este arquivo:** um resumo portátil de como a Nexum desenvolve software — arquitetura,
regras invioláveis e organização do portfólio. Anexe este documento numa conversa nova (Claude
Code, ChatGPT, qualquer IA) sempre que começar um sistema novo da carteira Nexum, ainda que ele
não more no mesmo repositório. Ele funciona tanto para sistemas vendidos ao governo (edital)
quanto para sistemas vendidos ao setor privado — a estratégia é a mesma, só muda quem é "o
cliente" nas seções 2 e 5.

---

## 1. Quem somos e como trabalhamos

A Nexum desenvolve sistemas de gestão (ERPs verticais) para vender como produto — hoje: **ERP
Público** (previdência/RPPS, setor público), e em desenvolvimento **Sistema de Frota** e
**Manutenção Predial** (setor privado). Cada sistema é um produto independente, mas todos seguem
a mesma estratégia de arquitetura e o mesmo processo de desenvolvimento, descritos abaixo.

Desenvolvimento é feito em dupla com uma IA (Claude Code), sessão por sessão, sempre com o
mesmo processo: ler o contexto no início → trabalhar em branch → PR → registrar progresso.

---

## 2. A estratégia em uma frase (NX-1 — Estratégia de Duas Fases)

> **Desenvolver rápido e barato na Fase 1, seguindo um conjunto de regras que transforma a
> Fase 2 numa troca de configuração — e não numa reescrita.**

| | **FASE 1 — Vitrine** | **FASE 2 — Contrato/Venda** |
|---|---|---|
| **Objetivo** | Produto completo, demonstrável, barato | Conformidade total, SLA, entrega ao cliente |
| **Quando** | Agora, até fechar o primeiro contrato/venda | A partir da assinatura |
| **Hospedagem do front** | Vercel | Nginx em container |
| **Banco** | Supabase (PostgreSQL gerenciado) | PostgreSQL gerenciado (nuvem nacional ou do cliente) |
| **Autenticação** | Supabase Auth | Keycloak (ou o SSO do cliente) |
| **Arquivos** | Supabase Storage | MinIO |
| **API** | `apps/api` em Node/TS | **a mesma**, em container |
| **Custo mensal** | ~R$ 350–550 (portfólio inteiro) | proporcional aos clientes ativos |

**Princípio único:** nada do que economiza tempo hoje pode custar reescrita amanhã. Se uma
decisão da Fase 1 for reversível por variável de ambiente, é permitida. Se exigir mexer em
código de negócio depois, é proibida — mesmo que seja mais rápida agora.

**O que NÃO muda entre as fases (≈90% do sistema, é onde está o esforço real):** todo o
front-end, toda a API e a regra de negócio, o schema do banco e as migrations, `tenant_id` +
RLS + `audit_log` + RBAC + exclusão lógica, contratos em `packages/types`, adapters de
integração, testes e CI.

---

## 3. As 11 regras invioláveis da Fase 1

Documento completo com o "porquê" de cada uma: `NX-1-estrategia-duas-fases.md` (raiz do
repositório `gestao-saas`). Resumo operacional:

1. Schema só muda por **migration versionada**. Nunca pelo painel do Supabase.
2. O **front nunca fala com o banco** — só com a `apps/api`.
3. `service_role` **só existe no servidor**. Nunca no front, nunca em variável de build.
4. Toda tabela de negócio nasce com `id`, `tenant_id`, `criado_em`, `criado_por`,
   `atualizado_em`, `atualizado_por`, `excluido_em`.
5. **Proibido referenciar `auth.users`.** Tabela `usuario` própria, com `provedor_id` para o
   id no provedor externo (Supabase hoje, Keycloak/SSO do cliente amanhã).
6. Policies com `current_setting('app.tenant_id')`, **nunca `auth.uid()`**.
7. **Nenhuma regra de negócio em Edge Function.** Processo longo vai para fila `pg-boss`.
8. Arquivo só entra e sai pela **interface de storage da API** (Supabase hoje, MinIO depois).
9. Dependência nova só entra se **rodar sem depender da internet externa** — ou atrás de uma
   interface trocável.
10. Toda escrita gera `audit_log` **com o ator identificado** (nunca `ator_id: null`); em
    Fase 2 completa, roda em transação com `SET LOCAL app.usuario_id/app.tenant_id/app.ip`.
11. **Migration, teste e documentação no mesmo PR** do módulo.

**Nunca `DELETE` em tabela de negócio — sempre `excluido_em`. Nunca SQL fora de migration.**

---

## 4. Como o portfólio Nexum é organizado (DECISION-012)

**Enquanto nenhum sistema for vendido**, todos os sistemas da Nexum compartilham a mesma
infraestrutura, para não pagar/gerenciar N contas sem necessidade:

- **1 repositório GitHub** (`nexumengenharia/gestao-saas`), **1 conta**. Cada sistema mora em
  `apps/<nome-do-sistema>/` — isolamento é por **pasta**, nunca por repositório.
- **1 conta Vercel**, mas **cada sistema tem seus próprios projetos** dentro dela (ex.:
  `nexum-erp-publico-web` + `nexum-erp-publico-api`; o próximo sistema seria
  `sistema-frota-web` + `sistema-frota-api`, e assim por diante).
- **1 projeto Supabase**, isolado por **schema** — cada sistema recebe o seu (`sistema_licitacao`
  já existe; um sistema novo ganharia `sistema_frota`, `sistema_manutencao_predial`, etc.). Nunca
  criar tabela no schema `public`.
- Issues de cada sistema levam a label `sistema:<nome>` para diferenciar no board compartilhado.

**Na venda de um sistema:** extrai-se só a pasta `apps/<sistema>/` para um repositório novo +
conta GitHub nova (plano Pro) + projeto Vercel novo + projeto Supabase novo
(`pg_dump --schema=<nome>` → restore). Script desse processo ainda não existe — construir
quando a primeira venda de fato acontecer.

**Para iniciar um sistema novo dentro deste portfólio:**
1. Criar a pasta `apps/<nome-do-sistema>/` no mesmo repositório (replicar a estrutura de
   `apps/nexum-erp-publico/`: `web/`, `api/`, `integrations/`, `supabase/migrations/`,
   `CLAUDE.md`, `CONVENTIONS.md`, `STATUS.md`).
2. Migration `0000_schema.sql` cria o schema novo do sistema (`create schema if not exists
   sistema_<nome>;`) e as tabelas seguindo as regras da seção 3.
3. Projetos Vercel novos (web + api), env vars apontando pro mesmo projeto Supabase (schema
   diferente na connection).
4. `CLAUDE.md` do sistema novo referencia este documento e o `NX-1-estrategia-duas-fases.md`
   da raiz — não reescrever as regras, só linkar.

---

## 5. Diferenças ao vender para o setor privado (em vez de governo)

A arquitetura das seções 2–4 é **idêntica** — a única coisa que muda é o conteúdo da Fase 2 e
o que precisa estar pronto na Fase 1:

| Tema | Setor público (edital) | Setor privado |
|---|---|---|
| Quem valida a Fase 1 | Comissão do edital, prova de conceito | Cliente em reunião de demonstração/trial |
| Integrações externas | PNCP, SICONFI, TCE, eSocial, gov.br | Depende do ramo (ex.: rastreadores de frota, sistemas de manutenção/CMMS, ERPs do cliente) |
| Autenticação Fase 2 | Keycloak + gov.br/ICP-Brasil | Keycloak (ou o SSO que o cliente já usa — Azure AD, Google Workspace) |
| Hospedagem Fase 2 | Nuvem nacional, às vezes on-premises no órgão | Depende do contrato — pode ficar de vez na nuvem gerenciada, sem precisar de on-premises |
| LGPD | Igual — aplica sempre | Igual — aplica sempre |
| Contrato/SLA | Definido em edital | Negociado diretamente com o cliente |

**Nas seções 5, 6 e 7 do `NX-1-estrategia-duas-fases.md`** (arquitetura-alvo, runbook de
virada e erros que anulam a estratégia) — os passos técnicos valem igual, só troque "o órgão"
por "o cliente" e ignore os itens específicos de licitação (PNCP, TCE, e-CNPJ para eSocial) a
menos que o sistema novo também precise deles.

---

## 6. Stack padrão (todos os sistemas do portfólio)

| Camada | Tecnologia |
|---|---|
| Banco + Auth (Fase 1) | Supabase (Postgres `sa-east-1`, RLS, Auth) |
| Backend | Node.js + TypeScript, Express — monólito modular por sistema |
| Frontend | Next.js + React, deploy Vercel |
| Integrações | Adapters isolados em `integrations/`, nunca chamados direto do módulo |
| Tipos compartilhados entre 2+ sistemas | `packages/types` (raiz do repo) |
| Contratos de API | Toda rota responde `ApiResponse<T>` |

**Regra de ESM:** `package.json` usa `"type": "module"` — todo import relativo precisa de
extensão `.js` explícita, mesmo apontando para um arquivo `.ts` (o `tsx` do dev local tolera
sem, o Node de produção não).

---

## 7. Processo de desenvolvimento (git/PR)

- 1 issue por requisito/funcionalidade, branch `feat/<escopo>-...`, PR (review próprio em
  projeto solo), `main` protegida.
- **Nunca commitar direto na `main`.** Sempre PR + merge (squash).
- Commits: `tipo(escopo): mensagem` — ex.: `feat(frota): motor de roteirização`.
- Ritual de fim de sessão: atualizar o `STATUS.md` do sistema (o que foi feito + bloco
  PRÓXIMA SESSÃO) antes de encerrar.

---

*Este documento é um resumo portátil. A fonte completa e sempre atualizada vive no repositório
`nexumengenharia/gestao-saas`: `NX-1-estrategia-duas-fases.md` (raiz) e
`apps/nexum-erp-publico/DECISIONS.md` (DECISION-012).*
