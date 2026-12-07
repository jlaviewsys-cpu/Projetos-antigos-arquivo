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

## Banco (Supabase / Postgres)
- Toda tabela de negócio tem `tenant_id uuid not null references tenant(id)`.
- Colunas de tempo: `criado_em`, `atualizado_em` (`timestamptz`).
- **RLS ligada + policy por perfil ANTES do merge.** Sem policy, não sobe.
- Toda escrita relevante grava em `audit_log` (trilha R34).
- Nomes em `snake_case`, em português.

## Backend (apps/api)
- TypeScript strict. Toda rota responde no contrato `ApiResponse<T>` de `packages/types`.
- Lógica de negócio em `services/`; rota só valida entrada e chama service.
- Nada de chamar sistema externo direto — sempre via `integrations/`.

## Frontend (apps/web)
- Consome a API sempre pelo tipo compartilhado. Trata `{ ok, data, error }`.
- Componente sem estado de servidor embutido; dados vêm da API.

## Git / GitHub (DECISION-006)
- 1 requisito da Matriz = 1 Issue (`R01`..`R42`), com dono.
- Branch por requisito: `feat/R05-folha-holerite`, `fix/R18-ofx-parser`.
- **PR obrigatório com review cruzado** (o outro dev, ou o Claude dele, revisa). `main` protegida.
- Commit: `tipo(escopo): mensagem` — ex: `feat(folha): motor de cálculo R01`.

## Divisão de donos (evita colisão)
- **Sócio** → domínio: folha, capital humano, financeiro, contábil (R01–R23, exceto integrações web).
- **Nilton** → plataforma, integração, segurança, UI (R18, R24–R42).
- **Em par** (definir contrato antes): R22 (empenho+contábil+patrimônio), R03/R15 (eSocial).

## Regra anti-divergência (a mais importante)
Antes de criar um tipo, uma rota ou uma tabela que o outro vá usar: **coloque o contrato em
`packages/types` e faça merge disso primeiro.** O outro constrói contra o contrato, não contra o seu código.
