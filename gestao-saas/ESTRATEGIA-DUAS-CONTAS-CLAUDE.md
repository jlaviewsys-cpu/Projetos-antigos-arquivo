# 📎 Estratégia de duas contas Claude — continuidade entre máquinas

**Nexum Engenharia e Tecnologia** · Versão 1.0 · 12/08/2026

**Para quem:** qualquer sessão de desenvolvimento com IA que retome um sistema do portfólio
Nexum numa máquina/conta diferente da que o começou. Cole este arquivo inteiro como a
primeira mensagem da conversa nova.

---

## 1. Por que isso existe

O Claude Code tem limite de uso semanal por conta. Quando os créditos de uma conta acabam no
meio do desenvolvimento, a solução é continuar numa **segunda conta Claude** (ex.: um plano Pro
separado) — em vez de esperar a semana virar. Isso pode acontecer na mesma máquina (só troca o
login) ou, como aqui, **numa máquina diferente**.

**O princípio único:** o **GitHub é a única fonte de verdade** entre as duas contas — nunca a
memória do Claude. Cada sessão de IA começa do zero de contexto; quem faz a ponte entre "onde a
sessão anterior parou" e "o que a sessão nova sabe" são os arquivos versionados no repositório
(`CLAUDE.md`, `STATUS.md`, o código em si), não uma lembrança do Claude. Por isso a disciplina de
**sempre commitar e enviar (push) antes de encerrar** importa mais aqui do que numa sessão comum
— se o trabalho ficar só numa máquina, a outra conta não tem como continuar.

## 2. O que NÃO muda entre as duas contas/máquinas

- **Conta GitHub e repositório:** `nexumengenharia/gestao-saas`, o mesmo de sempre — este
  projeto (Sistema de Frota, `apps/sistema-frota/`) é da **mesma conta Nexum**, não é um
  repositório novo nem uma cópia.
- **Conta Vercel e projeto Supabase:** também os mesmos — nenhuma credencial nova é criada só
  por trocar de máquina (ver `NEXUM-PORTFOLIO-CONTEXTO.md`, seção 4).
- **A estratégia NX-1** (`NX-1-estrategia-duas-fases.md`) e as 11 regras — valem igual, em
  qualquer máquina.

**Importante:** "conta Claude" (Anthropic, o assistente) e "conta GitHub" (`gh auth`, quem
assina os commits) são coisas **independentes**. Trocar de conta Claude não muda qual conta
GitHub faz os commits — isso é configurado à parte (seção 4).

## 3. O que muda

- A máquina física e o login do Claude Code.
- A pasta local do repositório não existe ainda na máquina nova — precisa clonar.
- Nenhum arquivo `.env.local` existe na máquina nova (são `gitignored` de propósito — nunca
  vão no `git clone`). Se o sistema já tiver `api/` com Supabase configurado, as chaves vêm do
  Bitwarden (`docs/CONTAS.md`), nunca copiadas por chat.

## 4. Checklist de preparação da máquina nova

Execute nesta ordem. Cada item tem como confirmar que deu certo.

1. **Instalar:** Git, Node.js (versão LTS — conferir `engines` em `package.json` da raiz se
   houver), [GitHub CLI (`gh`)](https://cli.github.com/).
   → confirmar: `git --version`, `node --version`, `gh --version` respondem.

2. **Clonar o repositório:**
   ```
   git clone https://github.com/nexumengenharia/gestao-saas.git
   cd gestao-saas
   git checkout feat/frota-shell-inicial
   ```
   → confirmar: `git log --oneline -1` mostra o commit mais recente da branch (deve aparecer
   "shell inicial do Sistema de Frota").

3. **Autenticar o `gh` CLI.** Aqui vale uma lição aprendida numa sessão anterior: a Vercel
   (plano Hobby) só aceita deploy de commits autorais de uma identidade GitHub específica —
   hoje é a conta **`nexumengenharia`**. Rode `gh auth login` e entre com essa conta se a
   intenção for eventualmente mesclar (`merge`) código na `main` (o que dispara deploy). Se
   quiser manter as duas identidades disponíveis (pessoal + `nexumengenharia`), rode
   `gh auth login` de novo com a outra conta — o `gh` guarda as duas e troca com
   `gh auth switch --user <nome>`.
   → confirmar: `gh auth status` lista a(s) conta(s) logada(s).

4. **Instalar dependências:**
   ```
   npm install
   ```
   (roda na raiz do monorepo — instala pra todos os `apps/*` de uma vez, workspaces npm).
   → confirmar: termina sem erro; `apps/sistema-frota/web/node_modules` existe.

5. **Ler nesta ordem** (é a mesma ordem que qualquer sessão deste sistema já segue):
   1. `NX-1-estrategia-duas-fases.md` (raiz) — as 11 regras invioláveis
   2. `NEXUM-PORTFOLIO-CONTEXTO.md` (raiz) — como o portfólio é organizado
   3. `apps/sistema-frota/CLAUDE.md` — contexto específico deste sistema
   4. `apps/sistema-frota/CONVENTIONS.md` — como codar aqui
   5. `apps/sistema-frota/STATUS.md` — **onde a sessão anterior parou** (bloco "PRÓXIMA
      SESSÃO" no final é o mais importante)

6. **Subir o projeto e confirmar visualmente:**
   ```
   cd apps/sistema-frota/web
   npm run dev
   ```
   Abrir `http://localhost:3010` (ou a porta que o terminal mostrar). Navegar por `/`, `/mapa`,
   `/dados` e alguma página de módulo (`/modulo/manutencao`).
   → confirmar: sem erro no terminal, sem tela em branco.

   **Nota:** este sistema ainda não tem `api/` nem Supabase configurado — é fase de frontend
   com dados de demonstração (`web/data/*.ts`), por decisão registrada no `CLAUDE.md` do
   sistema. Não é preciso `.env.local` nenhum pra rodar `npm run dev` nesta etapa.

## 5. Pendência que esta sessão nova deve resolver primeiro

O `STATUS.md` do Sistema de Frota registra que a **revisão visual com o Nilton ainda não
aconteceu** — é o primeiro item do bloco "PRÓXIMA SESSÃO". Antes de programar qualquer coisa
nova, mostre o que já existe (dashboard, `/mapa`, `/dados`, módulo de Manutenção) e espere
aprovação, exatamente como o `STATUS.md` pede.

**Há também uma decisão em aberto, não resolvida ainda:** existe um segundo protótipo de
Sistema de Frota, apelidado "TranspControl", numa pasta separada
(`C:\Projetos Saas\Carteira de projetos da Nexum\Sistema de Frota\`) — **fora do Git**, não
disponível nesta máquina nova via clone. Se a intenção for usar esse protótipo como referência
ou substituto, ele precisa ser transferido manualmente (ex.: zip) — não presuma que ele existe
até o Nilton confirmar.

## 6. Ritual obrigatório ao encerrar QUALQUER sessão (em qualquer máquina/conta)

Isto é o que faz a próxima sessão — nesta máquina ou na outra — conseguir continuar sem
gastar contexto re-explicando:

1. `git add` + `git commit` do que foi feito.
2. `git push` da branch (nunca deixar trabalho só local).
3. Atualizar `apps/sistema-frota/STATUS.md`: o que foi feito + bloco **PRÓXIMA SESSÃO**
   novo (tarefa seguinte, modelo sugerido).
4. Se o trabalho já estiver pronto pra `main`, abrir PR — mas **nunca commitar direto na
   `main`** (mesma regra de sempre, vale em qualquer conta/máquina).

---

*Este documento é específico da transição de máquina/conta em andamento. A estratégia de
portfólio (contas compartilhadas, organização por pasta) está em
`NEXUM-PORTFOLIO-CONTEXTO.md`; a arquitetura de duas fases está em
`NX-1-estrategia-duas-fases.md`. Nenhum dos três substitui o `STATUS.md` do sistema específico
— esse é sempre o ponto de partida real.*
