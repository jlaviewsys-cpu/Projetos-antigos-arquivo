# 🧭 MANUAL DE OPERAÇÃO — Como trabalhar (Nilton, solo)

> Resumido de propósito. Leia uma vez, depois siga a seção "Ritual diário".
> Norte técnico = `POC-PLANO.md`. Como codar = `CONVENTIONS.md`. Este arquivo = como trabalhar.

---

## 1. A ideia em uma frase
Um dev constrói **uma vertical por vez** (banco → backend → tela) em cima de uma **fundação comum**,
rastreando progresso por **GitHub (Issues + PRs)**, com Claude Code na marcha certa (Opus para
planejar, Sonnet para executar).

> O projeto começou com um sócio dono do domínio (folha, capital humano, financeiro, contábil).
> Ele saiu do desenvolvimento — ver `DECISIONS.md`. Todo o backlog R01–R42 é responsabilidade do
> Nilton agora.

## 2. Papéis
- **Nilton** → todo o backlog: plataforma, integração, segurança, UI **e** domínio (folha, capital
  humano, financeiro, contábil) — R01–R42.

## 3. Plano e como usar
- `/model opusplan` — planeja com Opus, executa com Sonnet automaticamente.
- `/clear` religiosamente entre tarefas de assuntos diferentes (ver seção 6) para não estourar o
  limite de uso no meio do dia.

## 4. Setup único (já feito)
1. Projeto **Supabase** (região São Paulo), schema `sistema_licitacao` (ver DECISION-010) e
   migrações rodadas.
2. App **web** (`web`) e **api** (`api`) — ver os READMEs de cada um.
3. `packages/types` compila e os dois apps importam dele.
4. Branch `main` protegida no GitHub (exige PR).
5. **42 Issues** (uma por requisito) usando o template `.github/ISSUE_TEMPLATE`.
6. Board (GitHub Projects): `Backlog → Em dev → Homologação → Aderente`.

## 5. Fluxo de cada requisito (repete até fechar os 42)
```
Pegar a Issue Rxx  →  git checkout -b feat/Rxx-...  →  desenvolver com Claude Code
   →  abrir PR  →  self-review (peça ao Claude "revise este diff")  →  merge em main
   →  mover card para "Aderente"  →  pegar a próxima
```

**Sempre referencie o número da Issue** (`#NN`) no commit ou no PR — é assim que o board
sabe qual tarefa avançou, sem reportar nada manualmente (GitHub já faz o linkage sozinho):
commit com `#NN` = "em andamento", PR aberto com `#NN` = "em revisão", Issue fechada = 100%
concluída. Ver `CONVENTIONS.md`, seção "Rastreio automático do board".

## 6. `/clear` e `/compact` — economizar uso do Claude Code
Cada mensagem que você manda reenvia **todo o histórico da conversa**. Se você depurou folha por 1h
e agora vai mexer em conciliação, sem limpar você paga pelos dois assuntos em cada mensagem nova.
- **`/clear`** = zera a conversa e começa do zero. O `CLAUDE.md` e os arquivos do projeto continuam lá;
  só o histórico do chat some. **Use ao trocar de tarefa.** (Não tem desfazer — se precisar guardar
  algo, copie antes.)
- **`/compact`** = resume a conversa até aqui e continua, liberando espaço sem perder o essencial.
  **Use no meio de uma tarefa longa** que você quer continuar.
- Regra de bolso: `/clear` ao começar tarefa nova, `/compact` para continuar uma longa.

---

## 🔁 RITUAL DIÁRIO (o que fazer todo dia)

**Início (5 min):**
1. Rode `/iniciar-sessao` (skill) — sincroniza o repo e reporta onde parou.
2. Olhar o board: o que está "Em dev" e o que é prioridade (críticos primeiro).
3. Escolher UMA Issue, mover para "Em dev", criar a branch.

**Durante o dia (Claude Code):**
4. Trabalhar UMA Issue por vez, na sua branch.
5. `/model opusplan` no começo; `/clear` ao trocar de assunto.
6. Antes de mudança grande (3+ arquivos): pedir o plano primeiro, ler, corrigir, depois deixar executar.
7. Terminou o requisito → abrir PR.

**Fim do dia:**
8. Rode `/encerrar-sessao` (skill) — commita, faz push, registra progresso na Issue, atualiza STATUS.md.
9. Mover os cards no board.

---

**Erros que matam produtividade (não cometer):**
- Construir sem contrato compartilhado (`packages/types`) entre verticais → peças que não encaixam.
- Deixar Opus ligado o dia todo → limite estoura. (Use `opusplan`.)
- Não usar `/clear` → paga histórico inteiro toda mensagem.
- Coordenar por markdown editado à mão fora do ritual → gera divergência com o board. (Use Issues/PRs.)
