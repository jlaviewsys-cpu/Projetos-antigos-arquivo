---
name: Requisito da PoC (R01–R42)
about: Uma issue por requisito da Matriz
title: "Rxx — <resumo do requisito>"
labels: poc
---

**ID:** Rxx
**Área:** (folha / financeiro / compras / segurança / interop.)
**Método de comprovação:** T (teste prático) / D (demonstração) / E (evidência documental)
**Dono:** nilton / socio / par
**Dificuldade:** 🔴 crítico / 🟠 alta / 🟡 média / 🟢 baixa

### Cenário da PoC (o que a Comissão vai testar)
> Copiar da coluna da Matriz em POC-PLANO.md

### Evidência exigida
> O que precisa aparecer na tela/relatório para ser "Aderente"

### Critério de pronto (Definition of Done)
- [ ] Funciona com dado arbitrário (não hardcoded — cláusula 5.5)
- [ ] Demonstrável em ≤ 20 min
- [ ] RLS + policy (se toca dado)
- [ ] Grava em audit_log (se escreve)
- [ ] PR revisado e mergeado em `main`
- [ ] Ensaiado no dry-run
