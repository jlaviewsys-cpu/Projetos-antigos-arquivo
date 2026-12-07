# Nexum — Portfólio de Sistemas

Monorepo compartilhado do portfólio de sistemas da Nexum (ver `apps/nexum-erp-publico/DECISIONS.md`,
DECISION-012). Cada sistema mora isolado em `apps/<nome-do-sistema>/`, com seu próprio `api/`, `web/`,
`integrations/`, `supabase/` e documentação — este README é só um índice, o contexto de cada sistema
vive dentro da sua pasta.

## Sistemas

| Sistema | Pasta | Descrição |
|---|---|---|
| Nexum ERP Público (previdência/RPPS) | [`apps/nexum-erp-publico/`](apps/nexum-erp-publico/CLAUDE.md) | ERP de gestão pública/previdenciária — origem: PoC SPPREV 90011/2026, hoje produto de carteira. |

Para trabalhar em um sistema específico, comece pelo `CLAUDE.md` dentro da pasta dele (ex.:
[`apps/nexum-erp-publico/CLAUDE.md`](apps/nexum-erp-publico/CLAUDE.md)) — é o ponto de entrada com a
ordem de leitura obrigatória daquele sistema.

## O que é compartilhado entre todos os sistemas

- `.claude/skills/` — skills do Claude Code reutilizáveis entre sistemas (ex.: `metodo-nexum`).
- `.github/` — CI e templates de PR/issue, comuns ao repositório inteiro.
- `packages/types/` — **não existe hoje contrato compartilhado entre sistemas** (cada sistema ainda
  define seus próprios tipos dentro da própria pasta); esta pasta fica reservada para o dia em que
  houver um contrato genuinamente comum entre dois ou mais sistemas do portfólio.

## Infraestrutura compartilhada (temporária)

Enquanto nenhum sistema for vendido, todos compartilham a mesma conta GitHub, o mesmo projeto Vercel
e o mesmo projeto Supabase (isolado por schema Postgre por sistema) — ver DECISION-010 e DECISION-012
em `apps/nexum-erp-publico/DECISIONS.md`. Na venda de um sistema, sua pasta é extraída para um
repositório/conta/projeto próprios.

## Comandos na raiz

Os scripts do `package.json` raiz rodam em todos os workspaces (`--workspaces --if-present`):

```bash
npm install       # instala tudo (todos os sistemas)
npm run dev        # sobe api+web de todos os sistemas
npm test            # roda os testes de todos os sistemas (vitest, glob recursivo)
npm run typecheck  # tsc --noEmit em cada workspace
npm run build       # build de produção de cada workspace
```

Para trabalhar só num sistema, entre na pasta dele e rode os mesmos comandos lá dentro (ex.:
`cd apps/nexum-erp-publico/api && npm run dev`).
