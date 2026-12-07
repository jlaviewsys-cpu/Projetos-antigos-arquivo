# api — Backend (Node.js + TypeScript)

Lógica pesada: motor de folha (R01/R05), cálculos financeiros (R16/R17/R19), 3-way matching (R20),
liquidação integrada (R22), orquestração das integrações (eSocial, SIAFEM, OFX).

## Primeiro setup (Dia 1)
```bash
cd api
npm init -y
npm i express zod @supabase/supabase-js
npm i -D typescript tsx @types/node @types/express
npx tsc --init
```
Estrutura: `routes/` (valida entrada) → `services/` (regra de negócio) → `integrations/` (externo).
Toda rota responde `ApiResponse<T>` de `packages/types`. Ver `CONVENTIONS.md`.
