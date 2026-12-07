# web — Frontend (Next.js + React, deploy Vercel)

UI, dashboards com drill-down (R24/R25/R38), portais (fornecedor R21), telas responsivas (R26/R37),
formulários (R39), workflow visual (R29).

## Primeiro setup (Nilton, Dia 1)
```bash
cd web
npx create-next-app@latest . --typescript --app --eslint
npm i @supabase/supabase-js
```
Depois importe os contratos de `packages/types`. Consuma a API sempre por `ApiResponse<T>`.

Ver `CONVENTIONS.md` antes de codar.
