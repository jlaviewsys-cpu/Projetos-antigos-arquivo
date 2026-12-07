# 🔄 STATUS ATUAL

> **Norte real: `POC-PLANO.md`.** Este arquivo é só um resumo do momento.
> As tarefas detalhadas vivem em **GitHub Issues** (R01–R42), não aqui.

---

## 📅 Data: 2026-07-09

## ▶️ PRÓXIMA SESSÃO — leia isto primeiro
**Modelo:** 🟢 **Sonnet** (seguir `docs/PADRAO-VERTICAL.md`; Opus só quando indicado abaixo)
**Prompt de partida:** "Leia CLAUDE.md, STATUS.md e docs/PADRAO-VERTICAL.md. Continue pelo PRÓXIMA SESSÃO do STATUS.md."

**Tarefa da próxima sessão (Nilton):** persistência no Supabase (projeto já criado, 0001 rodada):
1. Rodar `supabase/migrations/0002_conciliacao.sql` no SQL Editor (mesmo processo da 0001)
2. Criar `.env.local` no apps/api com as chaves (Dashboard → Settings → API) — chaves no Bitwarden, preencher `docs/CONTAS.md`
3. Gravar importações R18 e envios R27 no banco (tenant + `audit_log`)
4. Login Supabase Auth + perfis FULL/LIMITED/VIEWER → prepara R32/R33

**Sessões com Opus (só estas):** motor de folha R01/R05 (sócio, planejamento), eSocial R03/R15 (quando o e-CNPJ A1 chegar), R22 (transação integrada).

---


### ✅ Feito em 09/07
- Fundação do repo corrigida (package.json/workspaces, CLAUDE.md, SETUP.md, docs obsoletos → `docs/arquivo/`, CI + template de PR, bug do `setup-github.sh`)
- **R18 (spike) FUNCIONANDO:** parser OFX + categorização explicável + API + tela `/conciliacao` + migração 0002
- **R27 (spike) FUNCIONANDO:** simulador SIAFEM determinístico + API + tela `/siafem` (monitor envio/retorno) — 14 testes no total
- Edital anexado (`docs/edital/`) + DECISION-007 (infra pós-PoC: Supabase Pro → Team/Enterprise)
- `docs/PADRAO-VERTICAL.md`: receita para implementar os demais requisitos (referências R18/R27)
- `docs/CONTAS.md`: inventário de contas (senhas → Bitwarden, nunca no repo)

### ⏭️ Próximo imediato
1. Push para o GitHub (GitHub Desktop) + rodar `bash scripts/setup-github.sh` (criar as 42 issues/milestones)
2. Verificar/comprar **e-CNPJ A1 (ICP-Brasil)** — bloqueador do eSocial (R03/R15)
3. Criar 2 projetos Supabase `sa-east-1` (homolog + prod, cobre R40) e rodar `supabase/migrations/0001_fundacao.sql`
4. Persistência R18/R27 no Supabase + Auth/perfis (R32/R33)
5. Coletar certificados ISO/SOC2 dos provedores (R42 — 30 min)


**Fase:** 🔄 **PIVÔ (10/07/2026):** desclassificados da disputa SPPREV. O sistema vira **produto de carteira da Nexum**
para futuros editais do mesmo objeto. Matriz R01–R42 permanece como backlog; sem prazo externo.
A metodologia deste projeto foi extraída para a skill `metodo-nexum` (usar em novos editais).

### 🟡 EM ANDAMENTO (Semana 1)
- Scaffold da stack (Supabase + Node/TS + React/Vercel)
- Spikes de viabilidade dos críticos: R01/R05 (folha), R03/R15 (eSocial), R18 (OFX), R22 (empenho/contábil), R27 (SIAFEM)

### ✅ CONCLUÍDO
- Estudo do edital + Matriz de Requisitos (42 itens)
- `POC-PLANO.md`, DECISIONS-005 (stack) e -006 (coordenação)

### 🔴 BLOQUEADORES / RISCOS
- Escopo × prazo: 42 requisitos all-or-nothing em 4 semanas. Decisão go/no-go ao fim da Semana 1.

---

## 📋 Divisão macro
- **Sócio:** regras de domínio (folha, financeiro, contábil) — R01–R23 (exceto integrações web).
- **Nilton:** plataforma, integração, segurança, UI — R18, R24–R42.
- **Em par:** R03/R15 (eSocial), R22 (integração nativa).

---

**Última atualização:** 2026-07-08
