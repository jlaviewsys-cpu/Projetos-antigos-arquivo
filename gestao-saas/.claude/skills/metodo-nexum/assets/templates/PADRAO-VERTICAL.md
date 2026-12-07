# 🧱 PADRÃO DE VERTICAL — a receita para implementar QUALQUER requisito Rxx

> **Para o Claude (Sonnet, Opus ou Haiku) e para os devs:** R18 e R27 são as implementações de
> referência. NÃO invente estrutura nova — copie o padrão delas. Esta receita existe para que
> qualquer sessão produza o mesmo resultado com qualidade igual.

## A receita (ordem fixa)

1. **Ler a issue do requisito** (GitHub) — cenário, evidência exigida, método (T/D/E).
2. **Migração** `supabase/migrations/NNNN_nome.sql` — se o requisito guarda dado.
   Copiar convenções da `0002_conciliacao.sql`: `tenant_id` + RLS policy + trigger `set_atualizado_em`.
3. **Tipos/contratos**: se api e web compartilham um tipo novo → `packages/types` PRIMEIRO, merge antes.
4. **Integração externa?** → adapter em `integrations/<sistema>/` com interface + implementação
   (real ou simulada). Referência: `integrations/siafem/simulador.ts` (validação determinística,
   mensagens explicáveis) e `integrations/banco/` (parser + motor com campo `regra`).
5. **API**: rota em `apps/api/src/routes/<modulo>.ts` — valida com zod, responde `ApiResponse<T>`,
   registra no `app.use()` do `index.ts`. Referência: `routes/siafem.ts`.
6. **Web**: página em `apps/web/app/<modulo>/page.tsx` — client component, estilos inline
   (sem framework CSS), estados de erro visíveis. Link no `layout.tsx`. Referência: `app/siafem/page.tsx`.
7. **Testes**: `*.test.ts` ao lado do código (vitest roda da raiz: `npm test`).
   Testar SEMPRE com dado inválido também — a Comissão vai fazer isso.
8. **Verificar**: `npm test` + `npx tsc --noEmit` no apps/api + `npx next build` no apps/web.
9. **Commit**: `feat(Rxx): descrição` · branch `feat/Rxx-nome` · PR com o template (DoD).

## Princípios que NÃO se negocia (cláusula 5.5 do edital)
- Nada de resultado hardcoded ou base pré-alimentada. Todo fluxo funciona com **dado arbitrário**.
- Toda decisão automática do sistema é **explicável na tela** (campo `regra`/mensagem legível).
- Erro de entrada gera **mensagem clara**, nunca stack trace — robustez também é evidência.

## Uso de modelo (economia de crédito)
- **Sonnet**: implementar requisitos seguindo esta receita (é o caso de ~35 dos 42).
- **Opus** (ou `/model opusplan`): SÓ para desenho novo sem referência — motor de folha (R01/R05),
  transporte eSocial com certificado (R03/R15), transação integrada (R22). Planejar com Opus,
  executar com Sonnet.
- Sessão nova: pedir para ler `CLAUDE.md` → `STATUS.md` → este arquivo. `/clear` ao trocar de requisito.

## Estado das referências
| Ref | O que já existe |
|-----|-----------------|
| R18 | parser OFX + categorizador explicável + `POST /api/conciliacao/importar` + tela `/conciliacao` + migração 0002 + 9 testes |
| R27 | simulador SIAFEM determinístico + `POST /api/siafem/liquidacoes` + `GET /api/siafem/monitor` + tela `/siafem` com polling + 5 testes |

## Pendências transversais (fazer quando o Supabase existir)
- Persistência R18/R27 no Supabase (migração 0002 pronta; gravar em `audit_log` a cada escrita).
- Auth (login Supabase) + perfis FULL/LIMITED/VIEWER nas telas → cobre R32/R33 de uma vez.
