---
name: encerrar-sessao
description: Fim de sessão do projeto GestaoSaaS (PoC SPPREV). Resume o que foi feito, commita na branch, faz push, registra o progresso na Issue e deixa tudo alinhado no GitHub. Use ao terminar de trabalhar.
---

# Encerrar sessão — GestaoSaaS (PoC SPPREV)

Você vai fechar a sessão com segurança e registrar tudo no GitHub. Execute NA ORDEM.
**Regra de ouro: NUNCA commitar/pushar na `main` — só na branch da Issue. Confirme antes de push.**

## 1. Levantar o que foi feito
```bash
git branch --show-current && git status --short && git diff --stat
```
Resuma para o usuário, em 3–5 linhas, o que mudou nesta sessão e a qual requisito Rxx corresponde.

## 2. Confirmar
Mostre o resumo e pergunte: *"Posso commitar e enviar isso?"* Só prossiga com o OK do usuário.

## 3. Commit na branch (nunca na main)
Confirme que NÃO está na `main`. Se estiver, crie/vá para a branch `feat/Rxx-...` antes.
```bash
git add -A
git commit -m "tipo(escopo): <resumo do que foi feito> (Rxx)"
git push -u origin "$(git branch --show-current)"
```
Use um `tipo` correto: feat, fix, docs, refactor, test, chore.

## 4. Abrir/atualizar o Pull Request
```bash
gh pr create --repo nexumengenharia/gestao-saas --fill --base main 2>/dev/null \
  || echo "Abra o PR manualmente no GitHub (Compare & pull request)."
```

## 5. Registrar o progresso na Issue (é o histórico oficial)
Comente na Issue Rxx o que ficou pronto e o que falta:
```bash
gh issue comment Rxx_NUMERO --repo nexumengenharia/gestao-saas \
  --body "Sessão <data>: <o que foi feito>. Falta: <o que resta>. PR: <link>." 2>/dev/null \
  || echo "Sem gh: comente manualmente na Issue e mova o card no board."
```
Oriente o usuário a mover o card no board: **Em dev → Homologação** (se está funcionando aguardando
validação) ou **→ Aderente** (só quando o requisito passa 100% e o PR foi mergeado).

## 6. Recapitular para a próxima sessão + progresso
Mostre o progresso atualizado:
```bash
gh api repos/nexumengenharia/gestao-saas/milestones --jq \
 '.[] | "\(.title): \(.closed_issues)/\(.open_issues + .closed_issues) concluidas"' 2>/dev/null || true
```
Diga em 2–3 linhas: **onde estamos no cronograma e o % concluído**, o que ficou pronto, o que fica de
blocker/pendência, e qual o próximo requisito sugerido (crítico primeiro).

**Não** edite STATUS.md/SYNC.md à mão — o registro vive na Issue e no board (evita conflito de merge).
