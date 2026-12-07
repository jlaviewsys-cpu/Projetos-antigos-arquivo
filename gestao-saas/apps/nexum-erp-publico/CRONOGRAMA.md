# 📅 CRONOGRAMA E CONTROLE DE PROGRESSO — PoC SPPREV (06/08/2026)

> **⚠️ OBSOLETO (pós-pivô 10/07/2026, ver DECISIONS.md):** o cronograma de 4 semanas abaixo
> era amarrado à data da PoC (06/08/2026), que não existe mais — a disputa foi encerrada por
> desclassificação e o sistema virou produto de carteira, sem prazo externo. Os milestones
> reais no GitHub hoje são por **prioridade** (Críticos → Altos → Médios/baixos/documentais),
> não por semana — ver `POC-PLANO.md` seção 9 para o escopo ampliado (R43+) que se soma aos
> 42 originais. Mantido abaixo só como registro histórico do plano original.

> O controle **visual e automático** vive no GitHub (Milestones + board). Este arquivo é o plano de
> referência. O `%` concluído é calculado sozinho pelo GitHub conforme vocês fecham as Issues.

## Como funciona o controle visual (2 ferramentas do GitHub)

1. **Milestones** (Issues → Milestones): cada semana é um milestone. O GitHub mostra uma **barra de
   progresso com % concluído automática** (issues fechadas ÷ total). Zero edição manual, zero conflito.
2. **Projects (board Kanban):** colunas `Backlog → Em dev → Homologação → Aderente`. Arrastar o card
   mostra visualmente onde cada requisito está.

**Para criar tudo de uma vez:** rode `bash scripts/setup-github.sh` (cria labels, os 4 milestones e as
42 Issues já distribuídas por semana). Depois, em Projects → New project → Board, e adicione as Issues.

## Cronograma de 4 semanas

| Semana | Período | Foco | Requisitos |
|--------|---------|------|-----------|
| **1** | 08–14/07 | **Go/No-Go dos críticos** — provar viabilidade do que não dá para fingir | R01, R03, R05, R15, R18, R22, R27 (7) |
| **2** | 15–21/07 | Requisitos de alta dificuldade + fundação de segurança | R02, R07, R08, R11, R16, R17, R19, R20, R23, R25, R35 (11) |
| **3** | 22–28/07 | Médios, baixos e documentais — fechar os 42 | R04, R06, R09, R10, R12, R13, R14, R21, R24, R26, R28, R29, R30, R31, R32, R33, R34, R36, R37, R38, R39, R40, R41, R42 (24) |
| **4** | 29/07–05/08 | **Dry-run e ensaio** — cada requisito cronometrado ≤20 min, com dados que vocês não prepararam | Ensaio dos 42 + ambiente de demo |

## Pendências que travam a Semana 1 (fazer HOJE)
1. **Rodar `bash scripts/setup-github.sh`** — as 42 issues e os milestones ainda não existem no GitHub (verificado em 09/07).
2. **Tornar o repositório privado** — estratégia da PoC está exposta publicamente.
3. **Certificado e-CNPJ A1 (ICP-Brasil)** — obrigatório para enviar eventos ao eSocial (R03/R15). Comprar/verificar já.
4. **Criar o projeto Supabase (sa-east-1) + scaffold `apps/api` e `apps/web`** — sem isso nenhum spike anda.
5. **Coletar certificados ISO/SOC2 dos provedores (R42)** — 30 min, antecipa 1 requisito.

## Marco crítico
**Fim da Semana 1 = decisão go/no-go.** Se algum dos 7 críticos não tiver caminho claro para "Aderente",
escalar (reduzir escopo, buscar biblioteca/serviço, ou reavaliar). Descobrir dia 14, não dia 05/08.

## Como ver o % a qualquer momento
- **No GitHub:** Issues → Milestones (barra por semana) ou o board.
- **No Claude Code:** rode `/iniciar-sessao` — ele reporta onde estamos e o % concluído.

## Meta de ritmo (para caber no prazo)
- Semana 1: 7 críticos com viabilidade provada.
- Semana 2: ~11 requisitos "Aderente".
- Semana 3: os ~24 restantes "Aderente" → **42/42 até 28/07**.
- Semana 4: só ensaio e ajuste. **Não entrar na Semana 4 com requisito faltando.**
