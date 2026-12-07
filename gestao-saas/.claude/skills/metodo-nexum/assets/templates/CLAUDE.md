# 🤖 CLAUDE.md — Contexto do GestaoSaaS (lido automaticamente pelo Claude Code)

**Projeto:** ERP SaaS de gestão pública — **produto de carteira da Nexum** (origem: PoC SPPREV 90011/2026, encerrada em 10/07/2026 por desclassificação na disputa).
**Novo objetivo:** completar os 42 requisitos da matriz como produto demonstrável para futuros editais do mesmo objeto. **Sem deadline externo** — qualidade > velocidade agora. A matriz R01–R42 continua sendo o backlog.

## Ordem de leitura obrigatória
1. **`POC-PLANO.md`** — norte: matriz dos 42, os 7 críticos, cronograma, donos
2. **`CONVENTIONS.md`** — como codar (estrutura, banco, git)
3. **`MANUAL-EQUIPE.md`** — papéis e fluxo GitHub
4. **`DECISIONS.md`** — DECISION-005 (stack) e DECISION-006 (coordenação)

> Documentos em `docs/arquivo/` são OBSOLETOS (plano antigo de "MVP genérico"). Não seguir.

## Como implementar um requisito
**Siga `docs/PADRAO-VERTICAL.md`** — R18 e R27 são as implementações de referência.
Não criar estrutura nova; replicar o padrão. Edital completo em `docs/edital/`.

## Stack (decidida — não rediscutir)
| Camada | Tecnologia |
|--------|-----------|
| Banco + Auth | Supabase (Postgres `sa-east-1`, RLS, Auth) |
| Backend | Node.js + TypeScript (`apps/api`) — folha, cálculos, integrações |
| Frontend | Next.js + React (`apps/web`) — deploy Vercel `gru1` |
| Integrações | Adapters em `integrations/` (eSocial real/homolog, SIAFEM simulado, OFX) |
| Tipos compartilhados | `packages/types` — contratos vivem AQUI, nunca redefinir |

## Estrutura real do repositório
```
apps/web        Next.js (Vercel) — UI, dashboards, portais
apps/api        Node/TS — lógica pesada
packages/types  Contratos compartilhados (merge ANTES de usar)
integrations/   Adapters de sistemas externos
supabase/       Migrações SQL (0001_fundacao.sql = base)
docs/arquivo/   Histórico obsoleto — ignorar
```

## Regras inegociáveis
- Toda tabela de negócio: `tenant_id` + RLS + policy **antes do merge**.
- Toda escrita relevante grava em `audit_log` (R34).
- Rotas respondem `ApiResponse<T>` de `packages/types`.
- Sistema externo só via `integrations/` (nunca direto do módulo).
- 1 issue por requisito, branch `feat/Rxx-...`, PR com review cruzado, `main` protegida.
- Commits: `tipo(escopo): mensagem` — ex.: `feat(folha): motor de cálculo R01`.
- **Cláusula 5.5 do edital:** nada de resultado hardcoded/base pré-alimentada — a Comissão entrega os dados na hora. Todo requisito T precisa funcionar com dado arbitrário.

## Equipe e divisão
- **Nilton** (`niltonferreiraribeiro`) — plataforma, integração, segurança, UI: R18, R24–R42
- **Sócio** — domínio (folha, capital humano, financeiro, contábil): R01–R23
- **Em par:** R03/R15 (eSocial) e R22 (empenho+contábil+patrimônio)

## Ritual de fim de sessão (OBRIGATÓRIO para qualquer modelo)
Antes de encerrar, atualize o `STATUS.md`: o que foi feito hoje + bloco **PRÓXIMA SESSÃO**
(tarefa seguinte e qual modelo usar: Sonnet por padrão, Opus só para desenho sem referência).
É assim que o time sabe onde parou sem gastar contexto.

## Dicas de sessão (Claude Code)
- `/clear` ao trocar de tarefa; `/compact` em tarefa longa; plano antes de mudança 3+ arquivos.
- Status/percentual do projeto: GitHub Issues + Milestones (não markdown manual).

**Última atualização:** 2026-07-09
