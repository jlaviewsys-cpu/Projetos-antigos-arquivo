# ⚙️ SETUP LOCAL — stack real (Supabase + api + web)

> Substitui o setup antigo (src/backend + PostgreSQL local + JWT manual). Ver DECISION-005.

## Pré-requisitos
- Node.js 20+ · Git · VS Code (ou similar)
- Conta no projeto **Supabase** do time (região `sa-east-1`) — pedir convite ao Nilton
- `gh` (GitHub CLI) autenticado — para issues/PRs

## 1. Clonar e instalar
```bash
git clone https://github.com/nexumengenharia/gestao-saas.git
cd gestao-saas
npm install
```

## 2. Variáveis de ambiente
Cada app tem um `.env.example` — copie para `.env.local` e preencha com as chaves do
projeto Supabase (Dashboard → Settings → API). **Nunca commitar `.env*`.**

```
SUPABASE_URL=...
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...   # só no api, nunca no web
```

## 3. Banco
As migrações vivem em `supabase/migrations/`. Para aplicar no projeto compartilhado:
Dashboard → SQL Editor → colar o conteúdo de `0001_fundacao.sql` (uma vez, feito pelo Nilton)
— ou `supabase db push` com o CLI vinculado.

## 4. Rodar
```bash
npm run dev --workspace api    # API em http://localhost:3001
npm run dev --workspace web    # Web em http://localhost:3000
```

## 5. Fluxo de trabalho
1 requisito = 1 issue (`R01`–`R42`) → branch `feat/Rxx-descricao` → PR → review do outro → merge.
Ver `CONVENTIONS.md` e `MANUAL-EQUIPE.md`.
