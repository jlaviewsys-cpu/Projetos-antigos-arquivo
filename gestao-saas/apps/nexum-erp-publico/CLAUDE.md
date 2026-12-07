# 🤖 CLAUDE.md — Contexto do GestaoSaaS (lido automaticamente pelo Claude Code)

**Projeto:** ERP SaaS de gestão pública — **produto de carteira da Nexum** (origem: PoC SPPREV 90011/2026, encerrada em 10/07/2026 por desclassificação na disputa).
**Novo objetivo:** completar os 42 requisitos da matriz como produto demonstrável para futuros editais do mesmo objeto. **Sem deadline externo** — qualidade > velocidade agora. A matriz R01–R42 continua sendo o backlog.

## Ordem de leitura obrigatória
1. **`NX-1-estrategia-duas-fases.md`** (raiz do repo) — as 11 regras invioláveis da Fase 1
2. **`POC-PLANO.md`** — norte: matriz dos 42, os 7 críticos, cronograma, donos
3. **`CONVENTIONS.md`** — como codar (estrutura, banco, git)
4. **`MANUAL-EQUIPE.md`** — papéis e fluxo GitHub
5. **`DECISIONS.md`** — DECISION-005 (stack) e DECISION-006 (coordenação)

> Documentos em `docs/arquivo/` são OBSOLETOS (plano antigo de "MVP genérico"). Não seguir.

## Como implementar um requisito
**Siga `docs/PADRAO-VERTICAL.md`** — R18 e R27 são as implementações de referência.
Não criar estrutura nova; replicar o padrão. Edital completo em `docs/edital/`.

## Stack (decidida — não rediscutir)
| Camada | Tecnologia |
|--------|-----------|
| Banco + Auth | Supabase (Postgres `sa-east-1`, RLS, Auth) |
| Backend | Node.js + TypeScript (`api/`) — folha, cálculos, integrações |
| Frontend | Next.js + React (`web/`) — deploy Vercel `gru1` |
| Integrações | Adapters em `integrations/` (eSocial real/homolog, SIAFEM simulado, OFX) |
| Tipos compartilhados | `packages/types` (raiz do repo) — contratos vivem AQUI, nunca redefinir |

## Estrutura real (este sistema mora em `apps/nexum-erp-publico/` — repo compartilhado
## com outros sistemas do portfólio Nexum, ver DECISION-012)
```
apps/nexum-erp-publico/
  web/            Next.js (Vercel) — UI, dashboards, portais
  api/            Node/TS — lógica pesada
  integrations/   Adapters de sistemas externos (só deste sistema, ainda não plugável)
  supabase/       Migrações SQL (0000_schema.sql = base, schema sistema_licitacao)
  docs/arquivo/   Histórico obsoleto — ignorar
  CLAUDE.md, CONVENTIONS.md, ... (este arquivo e os demais docs deste sistema)
packages/types/   Contratos compartilhados entre TODOS os sistemas do repo (merge ANTES de usar)
```

## Arquitetura — padrão NX-1, Fase 1 (LEIA `NX-1-estrategia-duas-fases.md` na raiz)

Estamos na **FASE 1**: hospedagem em Supabase + Vercel, por custo e velocidade.
Na **FASE 2** (após contrato) migramos para Docker em nuvem nacional, Keycloak e MinIO.
**O código NÃO pode mudar nessa migração.** Portanto:

**REGRAS INVIOLÁVEIS — recuse ou sinalize qualquer código que as viole:**
1. Schema só muda por migration versionada em `supabase/migrations`. Nunca pelo painel.
2. O front-end nunca acessa o banco. Só chama `apps/api`.
3. `service_role` só no servidor. Nunca no front, nem em variável de build.
4. Toda tabela de negócio tem: `id`, `tenant_id`, `criado_em`, `criado_por`, `atualizado_em`,
   `atualizado_por`, `excluido_em`.
5. Proibido referenciar `auth.users`. Use a tabela `usuario` própria, com `provedor_id`.
6. Policies usam `app_tenant_id()` / `current_setting('app.tenant_id')`, nunca `auth.uid()`.
7. Nenhuma regra de negócio em Edge Function. Processo longo vai para fila `pg-boss`.
8. Arquivos só pela interface de storage da API (implementações Supabase e MinIO).
9. Dependência nova só entra se rodar no servidor do órgão sem internet externa.
10. Toda escrita em transação com `SET LOCAL app.usuario_id/app.tenant_id/app.ip` + `audit_log`
    com ator identificado (nunca `ator_id: null`).
11. Migration, teste e documentação no mesmo PR do módulo.

**Nunca use `DELETE` em tabela de negócio — use `excluido_em`.**
**Nunca escreva SQL fora de migration.**
**Ao propor uma solução, diga explicitamente se ela sobrevive à Fase 2.**

## Regras inegociáveis (específicas deste sistema)
- Rotas respondem `ApiResponse<T>` de `packages/types`.
- Sistema externo só via `integrations/` (nunca direto do módulo).
- 1 issue por requisito, branch `feat/Rxx-...`, PR (review próprio, solo dev), `main` protegida.
- **Nunca commitar direto na `main`** — o plano Hobby da Vercel bloqueia o deploy por autor
  não-colaborador. Todo commit vai por PR + squash-merge.
- Commits: `tipo(escopo): mensagem` — ex.: `feat(folha): motor de cálculo R01`.
- **Cláusula 5.5 do edital:** nada de resultado hardcoded/base pré-alimentada — a Comissão entrega os dados na hora. Todo requisito T precisa funcionar com dado arbitrário.
- **ESM:** `package.json` usa `"type": "module"` — todo import relativo precisa de extensão
  `.js` explícita (mesmo apontando para `.ts`). O `tsx` do dev aceita sem; produção não.

## Equipe e divisão
- **Nilton** (`niltonferreiraribeiro`) — desenvolvimento solo de todo o backlog R01–R42.
  (Projeto começou com um sócio para o domínio de folha/financeiro/contábil; ele saiu do
  desenvolvimento — ver DECISIONS.md. Referências antigas a "Sócio" em outros documentos são
  histórico da PoC original.)

## Ritual de fim de sessão (OBRIGATÓRIO para qualquer modelo)
Antes de encerrar, atualize o `STATUS.md`: o que foi feito hoje + bloco **PRÓXIMA SESSÃO**
(tarefa seguinte e qual modelo usar: Sonnet por padrão, Opus só para desenho sem referência).
É assim que o time sabe onde parou sem gastar contexto.

## Dicas de sessão (Claude Code)
- `/clear` ao trocar de tarefa; `/compact` em tarefa longa; plano antes de mudança 3+ arquivos.
- Status/percentual do projeto: GitHub Issues + Milestones (não markdown manual).

## Decisão de Infraestrutura — 2026-07-21 (revisa a versão de 2026-07-18)

**Supabase:** portfólio inteiro em um único projeto, isolado por schemas.
- Este sistema ocupa o schema: `sistema_licitacao`
- Tabelas, RLS e funções devem ser criadas dentro deste schema, nunca no `public`
- Motivo: free tier, múltiplos demos, migração via pg_dump por schema na venda

**Repositório, GitHub e Vercel:** também compartilhados entre todos os sistemas do portfólio
por enquanto (ver DECISION-012 em `DECISIONS.md`) — não só o Supabase. Isolamento entre
sistemas é por **pasta** (`apps/<nome-do-sistema>/`), não por repositório/conta. Issues deste
sistema levam a label `sistema:nexum-erp-publico`.

**Migração ao vender:**
- Extrair `apps/nexum-erp-publico/` para um repositório novo + conta GitHub nova (Pro) +
  projeto Vercel novo.
- `pg_dump --schema=sistema_licitacao` → novo projeto Supabase do cliente → restore →
  atualizar env vars no Vercel novo.
- Script de migração completo ainda não existe — construir quando a primeira venda acontecer.

**Última atualização:** 2026-07-21
