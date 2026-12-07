---
name: metodo-nexum
description: Método Nexum para transformar um edital de licitação de software (pregão eletrônico, prova de conceito, sistema para órgão público) em um projeto de desenvolvimento pronto para executar em dupla com Claude. Use esta skill SEMPRE que o usuário anexar um edital, mencionar pregão/licitação/PoC/prova de conceito, pedir para "montar o projeto do edital", iniciar um novo sistema para órgão público, ou pedir para organizar um repositório GitHub para desenvolvimento em dupla (sócios) com divisão de requisitos, cronograma e rituais de sessão — mesmo que não cite a skill pelo nome.
---

# Método Nexum — do edital ao repositório pronto para desenvolver

Método validado no projeto GestaoSaaS (Pregão SPPREV 90011/2026): transforma um edital em
um repositório GitHub operacional, com matriz de requisitos, cronograma orientado a risco,
divisão de trabalho entre dois devs (cada um com seu Claude), e rituais que preservam o
contexto entre sessões e entre modelos (Sonnet/Opus).

**Princípio central:** o repositório É a memória do projeto. Nenhuma decisão, senha-inventário,
status ou próximo passo vive só na cabeça de alguém ou num chat — vive em arquivo versionado.

## Fase 0 — Ler o edital ANTES de qualquer estrutura

Não crie nada antes de extrair os fatos. Leia o edital completo (use a skill `pdf` se preciso)
seguindo o roteiro de caça às cláusulas em `references/analise-edital.md`. Produza a
**Ficha do Edital**: objeto, datas, método de avaliação, requisitos avaliados, SLA, LGPD,
certificações exigidas, integrações externas e regras da demonstração (se houver).
Mostre a ficha ao usuário e confirme antes de seguir — um fato errado aqui contamina tudo.

## Fase 1 — Perguntar o que o edital não diz

Use AskUserQuestion para o que falta (não pergunte o que já está no edital):
- Quem é a equipe e qual a divisão natural (quem domina o negócio, quem domina plataforma/integração)?
- Qual org/repo do GitHub? (repo **privado** — estratégia de licitação é vantagem competitiva)
- Stack: default validado = Supabase (Postgres `sa-east-1` + RLS + Auth) + Node/TypeScript
  (`apps/api`) + Next.js/React no Vercel (`apps/web`). Só desvie se o edital obrigar.
- Prazo real e datas de decisão (convocação, apresentação, assinatura).

## Fase 2 — Fundação do repositório

Gere a estrutura a partir de `assets/templates/` — são os arquivos reais do projeto de origem
(exemplo SPPREV); **adapte nomes, requisitos e datas ao edital novo**, preservando a estrutura:

| Template | Vira | Papel |
|----------|------|-------|
| `CLAUDE.md` | `CLAUDE.md` | Contexto auto-lido por qualquer sessão Claude: norte, stack, regras inegociáveis, ritual de fim de sessão |
| `POC-PLANO.md` | `PLANO.md` | Norte: ficha do edital, matriz de requisitos, críticos, cronograma, donos |
| `CONVENTIONS.md` | `CONVENTIONS.md` | Como codar: estrutura monorepo, banco (tenant+RLS), git, contratos em `packages/types` |
| `PADRAO-VERTICAL.md` | `docs/PADRAO-VERTICAL.md` | A receita passo a passo para implementar qualquer requisito + roteamento de modelo |
| `STATUS.md` | `STATUS.md` | Estado atual + bloco **PRÓXIMA SESSÃO** (tarefa e modelo) — o handoff entre sessões |
| `MANUAL-EQUIPE.md` | `MANUAL-EQUIPE.md` | Papéis, fluxo GitHub, ritual diário da dupla |
| `CONTAS.md` | `docs/CONTAS.md` | Inventário de contas SEM senhas (senhas → cofre Bitwarden) |
| `setup-github.sh` | `scripts/setup-github.sh` | Cria labels, milestones (% automático) e 1 issue por requisito — reescreva as issues com a matriz nova |
| `ci.yml` + `pull_request_template.md` | `.github/` | CI mínima e checklist DoD no PR |
| `0001_fundacao.sql` | `supabase/migrations/` | Base multi-tenant: tenant, perfis, audit_log, RLS ligada, trigger updated_at |

Estrutura de código: `apps/web`, `apps/api`, `packages/types`, `integrations/` (um adapter por
sistema externo — nunca chamar sistema externo de dentro de módulo), `supabase/migrations/`.

## Fase 3 — Matriz, riscos e cronograma (orientado a risco, não a módulo)

1. **Matriz de requisitos**: 1 requisito = 1 issue (Rxx), com método de comprovação, dificuldade
   (🔴 crítico / 🟠 alto / 🟡 médio / 🟢 baixo) e dono. O % de progresso vem dos milestones do
   GitHub — nunca de markdown editado à mão.
2. **Críticos primeiro (go/no-go)**: a Semana 1 ataca exclusivamente o que pode INVIABILIZAR o
   projeto (o que não dá para fingir numa demo ao vivo). Se um crítico não tiver caminho claro,
   é melhor descobrir na semana 1 do que na véspera.
3. **Inventário de bloqueadores externos no DIA 1** — a lição mais cara do projeto de origem:
   liste tudo que NÃO é código e tem prazo de terceiros (certificado digital e-CNPJ A1 para
   eSocial, contas gov.br, credenciamentos, acessos a ambientes de homologação externos,
   upgrade de plano de provedores). Dispare essas providências antes de escrever código.
4. **Ganhos rápidos**: requisitos documentais (certificados ISO/SOC2 do provedor etc.) custam
   minutos — antecipe-os e tire-os da mesa na semana 1.
5. **Ensaio como fase**: reserve a última fase para dry-run cronometrado de cada requisito com
   dados gerados por terceiros — porque é assim que uma Comissão testa.

## Fase 4 — Rituais e roteamento de modelo

- **Verticais de referência antes de escalar**: implemente 1–2 requisitos de ponta a ponta
  (migração → tipos → adapter → rota → tela → testes) como padrão. Os demais replicam.
  Um por dev, para os dois lados terem referência própria.
- **Roteamento de modelo** (economia sem perder qualidade): **Sonnet** para tudo que segue o
  PADRAO-VERTICAL com referência existente; **Opus** (ou `/model opusplan`) só para desenho
  sem referência — motores de cálculo complexos, integrações com transporte novo, transações
  multi-módulo. Deixe isso escrito no PADRAO-VERTICAL.
- **Ritual de fim de sessão (obrigatório, escrito no CLAUDE.md)**: toda sessão atualiza o
  STATUS.md com o que foi feito + bloco PRÓXIMA SESSÃO (tarefa seguinte e modelo a usar).
  Prompt de partida padrão de qualquer sessão nova:
  *"Leia CLAUDE.md, STATUS.md e docs/PADRAO-VERTICAL.md. Continue pelo PRÓXIMA SESSÃO do STATUS.md."*
- **Coordenação da dupla**: 1 issue por vez, branch `feat/Rxx-...`, PR com review cruzado,
  `main` protegida, contratos compartilhados mergeados ANTES de usar. Sync diário de 10 min.

## Princípios inegociáveis (herdados de demo ao vivo, valem sempre)

- **Nada hardcoded**: todo fluxo funciona com dado arbitrário que um avaliador entregar na hora.
- **Explicabilidade**: toda decisão automática do sistema mostra o porquê na tela (campo `regra`).
- **Erro legível**: entrada inválida gera mensagem clara, nunca stack trace — robustez é evidência.
- **Segurança desde o schema**: `tenant_id` + RLS + policy antes do merge; toda escrita relevante
  em `audit_log`; senha NUNCA no repositório (nem privado) — inventário em CONTAS.md, segredo no cofre.

## Encerramento da configuração

Termine a Fase 4 entregando ao usuário: (1) a Ficha do Edital, (2) o repo com fundação commitada,
(3) as issues criadas, (4) o inventário de bloqueadores externos com responsáveis, e (5) o bloco
PRÓXIMA SESSÃO preenchido no STATUS.md. A partir daí o desenvolvimento segue o PADRAO-VERTICAL.
