# 👋 LEIA PRIMEIRO — Briefing da equipe (GestaoSaaS / PoC SPPREV)

> Sócio: leia este arquivo inteiro uma vez. Ele explica **onde estamos, a estratégia e o que fazer**.
> Depois, os detalhes estão em 3 documentos indicados no fim.

---

## 1. Onde estamos (30 segundos)
Vencemos o **Pregão Eletrônico SPPREV nº 90011/2026** e passamos na habilitação. Agora falta **uma** etapa
para fechar o contrato: a **Prova de Conceito (PoC)**, uma demonstração ao vivo do sistema para a
Comissão Técnica da SPPREV.

- **Data da PoC: 06/08/2026** (~4 semanas).
- **Regra: tudo-ou-nada.** São **42 requisitos** (R01–R42). Cada um é avaliado como *Aderente* ou
  *Não aderente*. **Um único "Não aderente" reprova tudo** e chama o 2º colocado. Só há **uma** chance.
- Na PoC, **nós** instalamos e operamos a nossa solução; a Comissão entrega os dados (ponto, OFX, etc.)
  **na hora** e nós processamos ao vivo. Não dá para "chumbar" resultado.

O contrato depois é grande (36 meses, ERP completo), mas **nada disso importa se não passarmos na PoC.**
Então o foco das próximas 4 semanas é 100% nos 42 requisitos.

## 2. A virada de estratégia (por que os documentos antigos estão obsoletos)
O plano inicial do repositório ("MVP genérico", "SPRINT 1 = backend Express /health", 3 chats
Opus→Sonnet→Haiku sincronizados por markdown) **foi descartado** — não tinha relação com o que a PoC
cobra e gerava conflito de merge. O novo norte é o **`POC-PLANO.md`**. Ignore SYNC/PLANEJAMENTO/
DESENVOLVIMENTO/TAREFAS/WORKFLOW antigos.

## 3. A stack (decidida — ver DECISIONS.md)
Moderna e cloud-native, porque bate com o que o edital exige (web 100%, TLS, SSO, APIs, responsivo):
- **Supabase** — Postgres + Auth + RLS (região São Paulo). Perfis, trilha, segurança.
- **Node.js + TypeScript** — lógica pesada (folha, cálculos, integrações).
- **React / Next.js no Vercel** — telas, dashboards, portais.

DataFlex foi descartado (nicho, desalinhado ao edital, e o Claude Code rende muito mais em TS/React).
Seu conhecimento de ERP (regras de folha, financeiro, contábil) entra como **especificação** — é o mais
valioso que temos, e o Claude implementa junto com você mesmo que a stack seja nova pra você.

## 4. Como dividimos o trabalho (para não colidir)
Cada um é dono de uma **vertical** de ponta a ponta (banco → backend → tela), quase nunca tocando o
arquivo do outro:
- **Sócio (você)** → domínio: folha, capital humano, financeiro, contábil (**R01–R23**).
- **Nilton** → plataforma, integração, segurança, UI (**R18, R24–R42**).
- **Em par** só nas costuras: **R22** (empenho+contábil+patrimônio) e **R03/R15** (eSocial).

## 5. Como trabalhamos juntos
- **Fundação comum já pronta no repo** (schema, tipos compartilhados, camada de integração). Construímos
  em cima dela — nunca reinventamos padrão. Regra de ouro: se você cria um tipo/tabela que o outro vai
  usar, coloque o contrato em `packages/types` e faça merge disso **antes**.
- **GitHub é a coordenação:** 1 requisito = 1 Issue (R01–R42). Cada um trabalha numa branch
  `feat/Rxx-...`, abre **Pull Request**, o outro (ou o Claude dele) revisa, e só então entra na `main`.
  **Nada de editar arquivos de status à mão** — o quadro de Issues é a fonte da verdade.

## 6. Ritual diário (resumo)
- **Manhã (10 min, juntos):** o que terminei ontem, qual Issue pego hoje, algum crítico travando?
- **Durante o dia:** uma Issue por vez, na sua branch. Terminou → abre PR.
- **Fim do dia (10 min):** revisar o PR do outro, mergear, mover os cards, dizer o blocker de amanhã.

## 7. Claude Code — como usar bem
- **Planos:** Sócio usa **Max** (carrega o domínio pesado e os críticos de folha); Nilton usa **Pro**
  (plataforma/integração — mais Sonnet, `/clear` religioso para não estourar o limite).
- `/model opusplan` → planeja com Opus, executa com Sonnet (o padrão certo).
- `/clear` ao **trocar de tarefa** (senão o histórico inteiro é reenviado e o limite estoura).
- `/compact` para continuar uma tarefa longa.
- Antes de mudança grande (3+ arquivos): peça o plano primeiro, leia, corrija, depois deixe executar.

## 8. Seus 3 primeiros passos
1. **Acesso:** me passe seu username do GitHub para eu te dar acesso de escrita ao repo. Instale o
   **GitHub Desktop**, faça login com **sua conta**, e clone `nexumengenharia/gestao-saas`.
2. **Leia**, nesta ordem: `POC-PLANO.md` (o norte e a matriz dos 42) → `CONVENTIONS.md` (como codar) →
   `MANUAL-EQUIPE.md` (o fluxo detalhado).
3. **Setup Dia 1 (juntos):** criar o projeto Supabase (SP), rodar `supabase/migrations/0001_fundacao.sql`,
   subir os apps `web` e `api`, proteger a `main` e criar as 42 Issues (via `scripts/criar-issues.sh`).

## 9. Mapa dos documentos
| Arquivo | Para quê |
|---------|----------|
| `POC-PLANO.md` | **Norte.** Matriz dos 42 requisitos, críticos, cronograma de 4 semanas |
| `CONVENTIONS.md` | Como codar: estrutura, banco, git — para as duas metades encaixarem |
| `MANUAL-EQUIPE.md` | Como operamos: papéis, fluxo GitHub, ritual diário, `/clear` |
| `DECISIONS.md` | Por que decidimos assim (stack, coordenação) |
| `ISSUES-POC.md` | As 42 issues prontas para o GitHub |
| `CLAUDE.md` | Contexto que o Claude Code lê automaticamente |

---

**Resumo de tudo em uma frase:** temos 4 semanas para deixar 42 cenários "Aderente" ao vivo; dividimos por
vertical, construímos sobre uma fundação comum, coordenamos por GitHub, e atacamos primeiro os 7 críticos
(folha, eSocial, OFX, empenho/contábil, SIAFEM). Se esses passarem, o resto é tranquilo.
