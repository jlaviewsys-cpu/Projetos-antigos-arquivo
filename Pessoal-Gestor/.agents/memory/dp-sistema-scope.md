---
name: DP Master (dp-sistema) system scope
description: Brazilian Departamento Pessoal / payroll system — what's real vs simulated, payroll calc conventions, and key approximations.
---

The `dp-sistema` artifact is a full Brazilian HR/payroll (Departamento Pessoal) back-office: empresas, departamentos, cargos, funcionários, folha de pagamento/holerites, tabelas INSS/IRRF, guias (DCTFWeb/FGTS Digital/Seguro-Desemprego), eventos eSocial, certidões negativas/positivas, rotinas de admissão/demissão.

**Government integration is intentionally simulated, not live.** There is no digital certificate or government credential configured, so:
- Guia generation (`/guias/:id/generate`) fabricates a plausible barcode + valor and marks status "gerada" — meant for manual submission by the user.
- eSocial event "send" (`/esocial-events/:id/send`) generates a fake XML string + local protocol — meant to represent local readiness, not an actual transmission.

**Why:** the user explicitly scoped the first build this way, since real eSocial/DCTFWeb/FGTS Digital APIs require certificates/credentials. If the user later obtains a real digital certificate, check `artifacts/api-server/src/routes/guias.ts` and `esocial.ts` for the simulated handlers.

**Payroll calc convention:** INSS is progressive-by-bracket (sum across brackets); IRRF uses effective-rate-with-deduction on a single matching bracket (base = salário bruto − INSS); FGTS = 8% flat. Tax brackets stored per `tabela` (inss/irrf) + `ano`.

**Termination calc known simplifications** (in `terminationCalc.ts`):
- Férias vencidas: paid only if ≥2 full 12-month periods since admission (system doesn't track férias gozadas — explicit approximation, documented in code).
- FGTS multa base: estimated as 8% × salário × meses de contrato (not real deposit history). 40% multa for dispensa sem justa causa, 20% for acordo mútuo.

**Seguro-desemprego calc** (in `seguroDesempregoCalc.ts`):
- Only for `dispensa_sem_justa_causa` + ≥ 12 months tenure (applies first-request rule by default since request history is not tracked).
- Parcelas: 4 (12–23 months) or 5 (≥ 24 months). Value uses CODEFAT table (faixa1 80%, faixa2 50%+parcela fixa, teto R$2313.74, piso salário mínimo R$1518).
- Generates a guia tipo `seguro_desemprego` automatically on termination when eligible.

**Certificado Digital A1:** stored on company record (titular, validade, observacoes). Alert computed in `/reports/dashboard` for certs expiring within 30 days or already expired (`certificadosAlerta` array). Shown in Painel Inicial and Eventos eSocial.

**Certidões negativas/positivas:** separate `certidoes` table, CRUD via `/certidoes`. Types: federal_receita_federal, federal_tst, federal_fgts, estadual_sefaz, estadual_tj, municipal. Statuses: negativa, positiva, positiva_com_efeitos_negativos, vencida, aguardando. Alert for expired/near-expiry shown in Painel Inicial (computed client-side from `useListCertidoes`). Page at `/certidoes`.
