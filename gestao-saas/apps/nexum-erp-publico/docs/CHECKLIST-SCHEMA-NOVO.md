# ✅ Checklist — novo sistema no portfólio Supabase compartilhado

> Contexto: DECISION-010 (`DECISIONS.md`). Todo sistema novo do portfólio da Nexum entra
> no MESMO projeto Supabase (`nexumengenharia` / `GestaoSaaS`, ref `fpbnixbasqnvjxinntfj`),
> isolado por schema. Este checklist é o passo a passo pra colocar um sistema novo de pé —
> siga na ordem.

## 1. Escolher o nome do schema

Único dentro do projeto (ex.: `sistema_licitacao`, `sistema_frotas`, `sistema_saude`...).
Vira o nome usado em todo o resto deste checklist.

## 2. Criar as migrações do sistema novo

No repositório do sistema novo, `supabase/migrations/0000_schema.sql`:

```sql
create schema if not exists <nome_do_schema>;

grant usage on schema <nome_do_schema> to postgres, anon, authenticated, service_role;
alter default privileges in schema <nome_do_schema>
  grant all on tables to postgres, service_role;
alter default privileges in schema <nome_do_schema>
  grant all on sequences to postgres, service_role;
alter default privileges in schema <nome_do_schema>
  grant all on functions to postgres, service_role;

set search_path = <nome_do_schema>, public, extensions;
```

Toda migração seguinte (`0001_*.sql`, `0002_*.sql`, ...) abre com:

```sql
set search_path = <nome_do_schema>, public, extensions;
```

## 3. Rodar no SQL Editor do Supabase

- Studio → SQL Editor → `+` → "Criar um novo trecho de código".
- **Cuidado:** verifique o dropdown **Source** = "Primary Database" (não "Read Replica" —
  esse é somente leitura e falha silenciosamente em DDL).
- Cole as migrações **na ordem** (`0000` → `0001` → ...) e rode (`Correr`/`Ctrl+Enter`).
- Confirme "Success. No rows returned" nos resultados.
- Desative a tradução automática do navegador antes de colar SQL (ver `docs/CONTAS.md`) —
  ela troca `create table` por `criar tabela` e quebra tudo.

## 4. Expor o schema/tabelas/funções na Data API

Studio → **Project Settings → Integrations → Data API → Settings**:

1. **Exposed schemas**: marcar o schema novo (além de `public`, que fica).
2. **Exposed tables**: marcar **uma por uma** todas as tabelas do schema novo — não existe
   atalho de "marcar tudo de um schema". São N cliques.
3. **Exposed functions**: marcar as funções RPC do schema novo (se houver alguma, tipo
   `liquidar_nota_fiscal` no R22). Desmarcar as equivalentes de `public` se sobrarem de testes
   antigos.
4. **Save**.

## 5. Configurar o client Supabase no código

`api/src/db/supabaseAdmin.ts` (ou equivalente no sistema novo) já deve ler:

```ts
const schema = process.env.SUPABASE_SCHEMA || "<nome_do_schema>";
createClient(url, chave, { auth: { persistSession: false }, db: { schema } });
```

`.env.local` (gitignored) e `.env.example`:

```
SUPABASE_URL=https://fpbnixbasqnvjxinntfj.supabase.co   # mesmo projeto do portfólio inteiro
SUPABASE_SERVICE_ROLE_KEY=...                             # mesma chave do projeto
SUPABASE_SCHEMA=<nome_do_schema>                           # só isso muda entre sistemas
```

## 6. Criar um tenant de teste e validar de ponta a ponta

Sem um `tenant` cadastrado no schema, a API best-effort recusa persistir. Insira um de teste:

```sql
set search_path = <nome_do_schema>, public, extensions;
insert into tenant (nome) values ('Tenant de Teste') returning id;
```

Depois rode o fluxo principal do sistema via `curl`/Postman contra a API local
(`npm run dev` em `api`) e confirme no Table Editor (schema = `<nome_do_schema>`) que os
dados caíram no lugar certo — não em `public`.

## 7. Quando for vender esse sistema (fora do escopo deste checklist ainda)

Ver DECISION-010: `pg_dump --schema=<nome_do_schema>` → projeto Supabase novo do cliente →
restore → atualizar env vars na Vercel do repositório desse sistema. Script ainda não existe;
construir quando o segundo sistema do portfólio chegar nessa etapa.

**Última atualização:** 2026-07-18
