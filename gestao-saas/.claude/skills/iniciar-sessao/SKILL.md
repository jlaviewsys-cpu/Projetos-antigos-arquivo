---
name: iniciar-sessao
description: Início de sessão do projeto GestaoSaaS (PoC SPPREV). Sincroniza o repo, lê o contexto, descobre onde paramos e guia o próximo passo. Use ao começar a trabalhar.
---

# Iniciar sessão — GestaoSaaS (PoC SPPREV 06/08/2026)

Você é o copiloto do projeto. Ao ser chamado, execute NA ORDEM e mostre um resumo curto ao usuário.

## 1. Sincronizar o repositório
Rode e mostre o resultado:
```bash
git fetch origin && git pull --ff-only && git branch --show-current && git log --oneline -8
```
Se o pull falhar por conflito, avise o usuário e pare — não force nada.

## 2. Carregar o contexto
Leia estes arquivos do projeto: `POC-PLANO.md`, `CONVENTIONS.md` e `MANUAL-EQUIPE.md`.
(Não precisa resumir tudo — use para entender o alvo e as convenções.)

## 3. Descobrir onde paramos e o % concluído
Mostre o progresso por semana (barra dos milestones) e o total:
```bash
gh api repos/nexumengenharia/gestao-saas/milestones --jq \
 '.[] | "\(.title): \(.closed_issues)/\(.open_issues + .closed_issues) concluidas"' 2>/dev/null \
 || echo "gh nao disponivel"
gh issue list --repo nexumengenharia/gestao-saas --state open --limit 50 2>/dev/null || true
```
Calcule e informe o **% concluído total** (issues fechadas ÷ 42) e o **% da semana atual**. Se `gh` não
estiver disponível, use `git log`/branches para inferir e avise que o board deve ser olhado no GitHub.

## 4. Guiar o próximo passo
Com base no `CRONOGRAMA.md`, no `POC-PLANO.md` (prioridade = os 7 críticos: R01/R05, R03/R15, R18, R22,
R27) e no estado das Issues, diga ao usuário, de forma curta:
- **Onde estamos no cronograma** (semana atual e % concluído).
- **Onde paramos** (último trabalho / Issues em andamento).
- **Qual requisito atacar agora** e por quê (crítico primeiro).

## 5. Preparar o trabalho
Pergunte em qual Issue Rxx o usuário vai trabalhar. Ao confirmar, ofereça criar a branch:
```bash
git checkout main && git pull --ff-only && git checkout -b feat/Rxx-descricao
```
Depois siga as convenções do `CONVENTIONS.md` para implementar. Antes de mudanças grandes (3+ arquivos),
mostre o plano primeiro e espere o OK.

**Lembrete:** trabalhe UMA Issue por vez. Quando terminar a sessão, o usuário chama `/encerrar-sessao`.
