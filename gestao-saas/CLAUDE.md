# 🤖 CLAUDE.md — raiz do monorepo Nexum (portfólio de sistemas)

Este repositório é compartilhado entre vários sistemas da Nexum (ver DECISION-012 em
`apps/nexum-erp-publico/DECISIONS.md`). Este arquivo raiz é só um roteador — **não** contém o
contexto de nenhum sistema específico.

## ⚠️ Leia ANTES de qualquer sistema: `NX-1-estrategia-duas-fases.md`

Padrão de arquitetura da Nexum, válido para **todos** os sistemas do portfólio. Define as 11
regras invioláveis que mantêm o sistema portável: hoje em Supabase + Vercel (Fase 1, barato,
para desenvolver e vender), amanhã em Docker/nuvem nacional (Fase 2, após contrato) — **sem
reescrever código de negócio**.

Resumo operacional: schema só por migration · front nunca fala com o banco · `service_role` só
no servidor · toda tabela com `tenant_id` e colunas de auditoria · nada de `auth.users` ou
`auth.uid()` · nada de Edge Function · arquivos só por interface · dependência tem que rodar
offline · toda escrita com ator identificado no `audit_log` · nunca `DELETE`, sempre
`excluido_em`.

## Se você está trabalhando em um sistema específico

Vá para a pasta dele e leia o `CLAUDE.md` de lá primeiro — é o ponto de entrada real:

- **Nexum ERP Público** (previdência/RPPS, origem PoC SPPREV): leia
  `apps/nexum-erp-publico/CLAUDE.md` antes de qualquer coisa.

## O que é genuinamente compartilhado (raiz)

- `.claude/skills/` — skills reutilizáveis entre sistemas.
- `.github/` — CI e templates de PR/issue, comuns ao repo inteiro.
- `packages/types/` — reservado para contratos que vierem a ser compartilhados entre 2+
  sistemas (hoje nenhum existe — cada sistema define os próprios tipos na sua pasta).
- `package.json` raiz — workspaces npm que enxergam `apps/*/api`, `apps/*/web`,
  `apps/*/integrations` e `packages/*` de todos os sistemas.

Ver `README.md` para a tabela de sistemas do portfólio.
