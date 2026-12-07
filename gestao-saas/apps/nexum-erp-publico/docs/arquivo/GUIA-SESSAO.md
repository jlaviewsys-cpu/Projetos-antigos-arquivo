# 🧭 GUIA DE SESSÃO — Contexto completo + passo a passo (início e fim)

> **Como usar:** ao abrir um chat novo (Claude ou Claude Code), disponibilize/aponte este arquivo.
> Ele dá TODO o contexto do projeto e o passo a passo do que fazer. No fim tem um texto pronto para
> colar no começo de um chat novo.

---

# PARTE 1 — CONTEXTO COMPLETO (para primar qualquer chat)

**Projeto:** GestaoSaaS — solução SaaS corporativa para a São Paulo Previdência (SPPREV).
**Situação:** vencemos o Pregão Eletrônico SPPREV nº 90011/2026 e passamos na habilitação. Falta **uma**
etapa para o contrato: a **Prova de Conceito (PoC)**, demonstração ao vivo para a Comissão Técnica.

**Data da PoC: 06/08/2026.** Regra: **tudo-ou-nada.** São **42 requisitos (R01–R42)**; cada um é
*Aderente* ou *Não aderente*. **Um único "Não aderente" reprova tudo.** Só há uma chance. Na PoC nós
operamos a nossa solução e a Comissão entrega os dados na hora (não dá para "chumbar" resultado).

**Stack:** Supabase (Postgres + Auth + RLS, região São Paulo) · Node.js/TypeScript (lógica pesada) ·
React/Next no Vercel. DataFlex descartado.

**Divisão de donos e planos:**
- **Sócio** → domínio (folha, capital humano, financeiro, contábil): **R01–R23**. Usa o **plano Max**.
- **Nilton** → plataforma, integração, segurança, UI: **R18, R24–R42**. Usa o **plano Pro** (mais Sonnet, `/clear` religioso).
- **Em par:** R22 (empenho+contábil+patrimônio) e R03/R15 (eSocial).

**Prioridade absoluta — os 7 críticos (go/no-go da Semana 1):** R01/R05 (folha ao vivo), R03/R15
(eSocial), R18 (OFX), R22 (integração nativa), R27 (SIAFEM). Se algum for inviável, descobrir cedo.

**Fundação já no repositório:** schema base (`supabase/migrations/0001_fundacao.sql`), tipos
compartilhados (`packages/types`), camada de integração (`integrations/`), convenções (`CONVENTIONS.md`).

**Documentos (fonte da verdade de cada coisa):**
`POC-PLANO.md` (norte + matriz dos 42) · `CONVENTIONS.md` (como codar) · `MANUAL-EQUIPE.md` (fluxo) ·
`DECISIONS.md` (por quê) · `ISSUES-POC.md` (as 42 issues) · `LEIA-PRIMEIRO.md` (briefing do sócio).

---

# PARTE 2 — ONDE VIVE "O QUE FOI FEITO E O QUE VEM"

**A fonte da verdade é o GitHub — não um arquivo markdown editado à mão.** Três lugares:

1. **Board (GitHub Projects):** colunas `Backlog → Em dev → Homologação → Aderente`. Olhar o board
   responde na hora "o que falta, o que está em andamento, o que já passou".
2. **Issues (R01–R42):** cada requisito é uma Issue com dono. O **histórico do que foi feito** fica nos
   **comentários da Issue** (nunca dá conflito de merge, ao contrário de editar um .md juntos).
3. **Pull Requests:** cada entrega vira um PR revisado pelo outro. O histórico de código é automático.

> ❌ Não voltar a editar STATUS.md/SYNC.md à mão. Foi isso que gerava conflito. O board é o status.

---

# PARTE 3 — PASSO A PASSO: INÍCIO DE SESSÃO

Faça na ordem, todo dia, antes de codar:

1. **Sincronizar o repositório.** Abra o **GitHub Desktop** → confira que o repositório é `gestao-saas`
   → clique **Fetch origin** e depois **Pull origin**. (Isso puxa o que o sócio fez. Sempre primeiro,
   para não trabalhar em cima de coisa velha.)
2. **Olhar o board.** No navegador, abra o repositório → aba **Projects** → veja as **Issues atribuídas
   a você** e as colunas. Confirme o que está "Em dev" e o que é prioridade (críticos primeiro).
3. **Escolher UMA Issue.** Abra a Issue Rxx que vai fazer → em **Assignees**, coloque você → mova o card
   para **"Em dev"**. (Uma Issue por vez.)
4. **Criar a branch dela.** No GitHub Desktop: **Current branch → New branch**, nome `feat/Rxx-descricao`
   (ex: `feat/R05-folha-holerite`), criada a partir da `main` atualizada → **Publish branch**.
5. **Abrir o Claude Code na pasta do projeto.**
   - Rode **`/model opusplan`** (planeja com Opus, executa com Sonnet).
   - **No Pro (Nilton): dê `/clear`** se a conversa anterior era outro assunto.
   - Diga ao Claude: *"Estou na Issue Rxx. Leia POC-PLANO.md e CONVENTIONS.md. Vamos implementar este
     requisito seguindo as convenções."*
6. **Avisar o sócio** (WhatsApp/call, 1 linha): "hoje peguei a Rxx".

---

# PARTE 4 — PASSO A PASSO: FIM DE SESSÃO

Faça na ordem, ao terminar de trabalhar:

1. **Commitar na sua branch.** No GitHub Desktop, revise os arquivos alterados, escreva um resumo
   (ex: `feat(folha): motor de cálculo do holerite R05`) → **Commit to `feat/Rxx-...`**.
   *(Nunca commit direto na `main`.)*
2. **Enviar.** Clique **Push origin** (ou Publish).
3. **Abrir o Pull Request.** No navegador, o GitHub oferece "Compare & pull request". Abra o PR da sua
   branch → `main`. Descreva o que fez. Em **Reviewers**, marque o sócio.
4. **Registrar o progresso na Issue.** Comente na Issue Rxx: *o que ficou pronto* e *o que falta*. Mova
   o card: **"Homologação"** se está funcionando à espera de validação; **"Aderente"** só quando o
   requisito passa 100% e o PR foi mergeado. **É este comentário + card que mantém tudo alinhado.**
5. **Revisar o PR do outro** (se tiver): peça ao seu Claude *"revise este diff"*, aprove e faça o
   **Merge** do que estiver ok.
6. **Fechar o dia:** 1 frase no WhatsApp com o blocker que fica para amanhã. Pode fechar o Claude Code.

---

# PARTE 5 — TEXTO PRONTO PARA COLAR NUM CHAT NOVO

Copie e cole isto ao abrir um chat novo (ajuste o Rxx e início/fim):

```
Você é meu copiloto no projeto GestaoSaaS (Prova de Conceito SPPREV, 06/08/2026, 42 requisitos
tudo-ou-nada). Leia na pasta do projeto: GUIA-SESSAO.md, POC-PLANO.md e CONVENTIONS.md.
Eu sou o Nilton (plano Pro, dono de plataforma/integração/UI). Estou [INICIANDO / TERMINANDO] uma
sessão e vou trabalhar na Issue [Rxx]. Me guie pelo passo a passo do GUIA-SESSAO.md e me ajude a
[implementar / revisar / testar] esse requisito seguindo as convenções. Antes de mudanças grandes,
me mostre o plano primeiro.
```

---

**Resumo do ciclo:** Pull → olhar o board → pegar 1 Issue → branch → codar com Claude → commit → push →
PR → comentar na Issue e mover o card → revisar o PR do outro → 1 linha de blocker. Repete 42 vezes.
