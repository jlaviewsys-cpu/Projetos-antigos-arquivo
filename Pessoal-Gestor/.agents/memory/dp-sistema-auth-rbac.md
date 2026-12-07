---
name: DP Master auth & RBAC
description: How auth, sessions, MFA and role scoping work in dp-sistema's API server
---
- Session = HMAC-signed cookie `dp_session` (SESSION_SECRET, 8h TTL); passwords scrypt; MFA = hand-rolled RFC 6238 TOTP in `lib/auth.ts` (no external dep). All `/api` routes require auth except login/logout/healthz.
- Perfis: admin (usuários/auditoria), gestor (staff writes), servidor (self-service only). `requireStaff` guards mutations; `scopeToOwnEmployee` forces employeeId on list queries.
- **Why:** procurement edital requires ≥3 profiles, MFA and a permanent audit trail; audit middleware logs all mutations, never deletes.
- **Gotcha:** Express 5 `req.query` is a getter — middleware cannot assign `req.query.x`; must `Object.defineProperty(req, "query", { value: {...} })`. A silent assignment previously let servidor read other employees' data.
- Bootstrap admin seeded on start: admin@dpmaster.gov.br / admin123 (dev convenience; user must change password before production). SESSION_SECRET is mandatory in production (throws).
- Orval codegen: never name an OpenAPI component schema `<OperationId>Body` (e.g. `LoginBody` for operationId `login`) — it collides with orval's generated body alias and breaks the api-zod build. Avoid inline request bodies; always $ref named `...Input` schemas.
