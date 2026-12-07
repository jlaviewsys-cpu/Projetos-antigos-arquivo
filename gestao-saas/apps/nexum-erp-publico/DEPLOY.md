# 🚀 DEPLOY.md — fluxo de promoção Homologação → Produção (R41)

Este documento descreve, honestamente, como uma alteração vai do código até produção hoje —
e o que ainda falta para isolamento completo de dados entre ambientes (ver `STATUS.md`, R40
em backlog).

## O fluxo real (já em uso desde o início do projeto)

1. **Toda mudança nasce numa branch** `feat/Rxx-descricao`, nunca direto em `main`.
2. **PR aberto contra `main`** — a branch vira automaticamente um **Preview Deployment** no
   Vercel: uma URL HTTPS isolada e efêmera (`https://gestao-saas-git-feat-xxx-*.vercel.app`),
   com certificado TLS válido, exatamente como produção — esse é o ambiente de
   **homologação** de fato: a mudança é testada ali, ao vivo, antes de qualquer merge.
3. **Review próprio** (solo dev — ver `MANUAL-EQUIPE.md`): `tsc --noEmit`, suíte de testes,
   smoke test via curl contra a API real, e — quando a mudança é visual — teste manual no
   preview deployment.
4. **Squash-merge para `main`** — só depois da validação acima. O merge para `main` é o único
   gatilho de promoção para produção.
5. **Deploy automático de produção** — o Vercel detecta o push em `main` e publica a nova
   versão na URL de produção, sem passo manual.
6. **Rollback**, se necessário: qualquer deployment anterior do Vercel pode ser promovido de
   volta a produção com um clique/comando — não é preciso reverter código primeiro.

Isso já cumpre a parte de **transporte de código** com segurança: nada chega a produção sem
passar por um preview isolado primeiro, e o gatilho é sempre um merge revisado.

## O que este fluxo NÃO isola ainda (motivo de R40 continuar em backlog)

O banco (Supabase) é **um projeto único, compartilhado entre produção e todos os previews**
(ver DECISION-012/`DECISIONS.md` — free tier, múltiplos sistemas do portfólio). Ou seja: hoje,
uma alteração de dado feita testando um preview **grava na mesma base que produção usa** —
o isolamento é só na camada de aplicação (URL/deploy), não na de dados.

Para fechar R40 de verdade (bases isoladas ponta a ponta) falta uma decisão de infra: banco de
homologação separado — via **Supabase Preview Branches** (recurso pago, precisa plano Pro+) ou
um segundo projeto Supabase dedicado a homologação. Nenhuma das duas foi contratada ainda —
decisão de custo que cabe ao Nilton, não uma lacuna de código.

## Configuração dos projetos na Vercel (validada em 2026-07-29)

São **dois** projetos, e isso é por design — são aplicações diferentes, com builds diferentes:

| Projeto | Root Directory | Framework Preset | Observação |
|---|---|---|---|
| `nexum-erp-publico-web` | `apps/nexum-erp-publico/web` | Next.js | Precisa da env var `API_URL` apontando para a URL da API (sem barra no final) |
| `nexum-erp-publico-api` | `apps/nexum-erp-publico/api` | **Express** | O preset importa: é ele que ativa a detecção do *server entrypoint* |

**Deployment Protection:** desligada nos dois (o modo "Standard Protection" só libera domínio
customizado — como o projeto usa `*.vercel.app`, ele acabava bloqueando produção também).

**Arquitetura da API na Vercel:** não existe função catch-all em `api/`. O `src/index.ts`
chama `app.listen()` sempre, e a Vercel detecta o servidor Express e roteia toda requisição
para ele com o path completo preservado. Não recriar `api/[...path].ts` — aquela abordagem
resolvia só um segmento de path e quebrava toda rota aninhada.

**Armadilha de ESM:** o `package.json` da API e da `integrations` usa `"type": "module"`, então
todo import relativo precisa de extensão `.js` explícita (mesmo apontando para arquivo `.ts`).
O `tsx` usado em dev aceita sem extensão — o Node de produção não. Um import novo sem extensão
passa em todos os testes locais e só quebra em produção.

## Referências

- `CLAUDE.md` — decisão de infraestrutura (Supabase único, portfólio compartilhado)
- `STATUS.md` — checkpoint de 2026-07-28, R40 listado em backlog com o motivo acima
- `SETUP.md` — como rodar o projeto localmente
