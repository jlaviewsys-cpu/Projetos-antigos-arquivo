# 🧭 MANUAL DA EQUIPE — Como operar (Nilton + Sócio)

> Resumido de propósito. Leia uma vez, depois siga a seção "Ritual diário".
> Norte técnico = `POC-PLANO.md`. Como codar = `CONVENTIONS.md`. Este arquivo = como trabalhar juntos.

---

## 1. A ideia em uma frase
Dois devs constroem **verticais diferentes** em cima de uma **fundação comum**, coordenando por
**GitHub (Issues + PRs)**, cada um com Claude Code na marcha certa (Opus para planejar, Sonnet para executar).

## 2. Papéis
- **Sócio** → domínio: folha, capital humano, financeiro, contábil (R01–R23).
- **Nilton** → plataforma, integração, segurança, UI (R18, R24–R42).
- **Em par** só nas costuras: R22 e R03/R15.

## 3. Planos e como usar
- **Sócio → plano Max.** Carrega o trabalho mais pesado e faminto de Opus: o domínio inteiro
  (folha, capital humano, financeiro, contábil) e os críticos R01/R05 (folha) e R22 (integração nativa).
  Tem folga de uso, então pode usar Opus com mais liberdade.
- **Nilton → plano Pro.** Plataforma, integração, segurança e UI. O Pro tem teto de uso menor e Opus
  limitado, então: rode a maior parte em **Sonnet**, use `/model opusplan` (não deixe Opus ligado o dia
  todo) e dê **`/clear` religiosamente** entre tarefas (ver seção 6) para não bater o limite antes do almoço.
- **Padrão nos dois:** `/model opusplan` — planeja com Opus, executa com Sonnet automaticamente.

## 4. Setup único (Dia 1 — os dois juntos, ~meio período)
Esta é a hora mais importante da estratégia. Façam juntos e commitem em `main`:
1. Criar projeto **Supabase** (região São Paulo) e rodar `supabase/migrations/0001_fundacao.sql`.
2. Criar app **web** (`apps/web`) e **api** (`apps/api`) — ver os READMEs de cada um.
3. Conferir que `packages/types` compila e os dois apps importam dele.
4. Proteger a branch `main` no GitHub (exigir PR).
5. Criar as **42 Issues** (uma por requisito) usando o template `.github/ISSUE_TEMPLATE`.
6. Abrir o board (GitHub Projects): `Backlog → Em dev → Homologação → Aderente`.

Depois disso, **nunca mais** os dois mexem no mesmo arquivo ao mesmo tempo.

## 5. Fluxo de cada requisito (repete 42 vezes)
```
Pegar a Issue Rxx  →  git checkout -b feat/Rxx-...  →  desenvolver com Claude Code
   →  abrir PR  →  o outro (ou o Claude dele) revisa  →  merge em main
   →  mover card para "Aderente"  →  pegar a próxima
```
Regra anti-divergência: se o seu requisito cria um tipo/rota/tabela que o outro vai usar,
**coloque o contrato em `packages/types` e faça merge disso ANTES** de construir o resto.

## 6. `/clear` e `/compact` — economizar uso do Claude Code
Cada mensagem que você manda reenvia **todo o histórico da conversa**. Se você depurou folha por 1h
e agora vai mexer em conciliação, sem limpar você paga pelos dois assuntos em cada mensagem nova →
o limite estoura antes do almoço (principalmente no Pro).
- **`/clear`** = zera a conversa e começa do zero. O `CLAUDE.md` e os arquivos do projeto continuam lá;
  só o histórico do chat some. **Use ao trocar de tarefa.** Teste: se seu próximo pedido faria sentido
  num terminal recém-aberto, dê `/clear` antes. (Não tem desfazer — se precisar guardar algo, copie antes.)
- **`/compact`** = resume a conversa até aqui e continua, liberando espaço sem perder o essencial.
  **Use no meio de uma tarefa longa** que você quer continuar.
- Regra de bolso: `/clear` ao começar tarefa nova, `/compact` para continuar uma longa.

---

## 🔁 RITUAL DIÁRIO (o que fazer todo dia)

**Manhã (10 min, os dois juntos — pode ser no WhatsApp/call):**
1. Olhar o board: cada um diz o que terminou ontem e qual Issue pega hoje.
2. Checar os **críticos da Semana 1**: algum travando? (gatilho de go/no-go)
3. Confirmar que ninguém vai tocar o arquivo/tabela do outro. Se for costura, definir o contrato agora.

**Durante o dia (sozinho, no Claude Code):**
4. Trabalhar UMA Issue por vez, na sua branch.
5. `/model opusplan` no começo; `/clear` ao trocar de assunto.
6. Antes de mudança grande (3+ arquivos): pedir o plano primeiro, ler, corrigir, depois deixar executar.
7. Terminou o requisito → abrir PR.

**Fim do dia (10 min):**
8. Revisar o PR do outro (peça ao seu Claude: "revise este diff") e mergear o que estiver ok.
9. Mover os cards no board. O board é a fonte da verdade — **não** editar STATUS.md à mão.
10. 1 frase no chat da dupla: o que fica de blocker para amanhã.

**Sexta (Semana 4 em diante):**
- Dry-run: ensaiar cada requisito cronometrado em ≤20 min, com dados que **o outro** gerou (não você),
  porque é assim que a Comissão vai testar.

---

**Erros que matam produtividade (não cometer):**
- Dois mexendo no mesmo arquivo → conflito. (Divisão por vertical resolve.)
- Construir sem contrato compartilhado → duas metades que não encaixam.
- Deixar Opus ligado o dia todo → limite estoura. (Use `opusplan`.)
- Não usar `/clear` → paga histórico inteiro toda mensagem.
- Coordenar por markdown editado à mão → merge conflict. (Use Issues/PRs.)
