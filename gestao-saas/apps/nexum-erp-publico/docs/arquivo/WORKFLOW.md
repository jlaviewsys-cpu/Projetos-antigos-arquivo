# 🔄 WORKFLOW: Usando 3 Chats Sincronizados no Claude Code

**Objetivo:** Alternar entre Opus (planejamento), Sonnet (desenvolvimento) e Haiku (tarefas simples) mantendo contexto sempre sincronizado.

---

## 📋 Sistema de 3 Chats

### Chat 1: OPUS (Planejamento/Arquitetura)
```
Modelo: Opus 4.8
Uso: 
- Planejar features complexas
- Decisões arquiteturais
- Review de conceitos
- Estratégia geral

Exemplo: "Descreva a arquitetura do sistema de autenticação JWT"
Resultado: Plano detalhado em PLANEJAMENTO.md
```

### Chat 2: SONNET (Desenvolvimento)
```
Modelo: Sonnet 5
Uso:
- Implementar código
- Review técnico
- Refactoring
- Testes

Exemplo: "Crie o middleware JWT em src/backend/middleware/"
Resultado: Arquivos criados em DESENVOLVIMENTO.md
```

### Chat 3: HAIKU (Tarefas Simples)
```
Modelo: Haiku 4.5
Uso:
- Pequenas correções
- Ajustes rápidos
- Documentação
- Tarefas simples

Exemplo: "Adicione comentários ao arquivo auth.ts"
Resultado: Tarefas rápidas em TAREFAS.md
```

---

## 🔄 Sincronização Entre Chats

### Fluxo Recomendado:

```
1. OPUS
   ├─ Planeja o que fazer
   ├─ Atualiza PLANEJAMENTO.md
   └─ Escreve prompt pra SONNET

2. SONNET
   ├─ Lê PLANEJAMENTO.md
   ├─ Implementa o código
   ├─ Atualiza DESENVOLVIMENTO.md
   └─ Escreve prompt pra HAIKU (se necessário)

3. HAIKU
   ├─ Lê DESENVOLVIMENTO.md
   ├─ Faz ajustes rápidos
   ├─ Atualiza TAREFAS.md
   └─ Volta pro OPUS (próxima feature)

4. COMMIT
   ├─ Atualiza STATUS.md
   ├─ Atualiza SYNC.md
   └─ Git commit + push
```

---

## 📁 Arquivos de Sincronização

### PLANEJAMENTO.md
```
Mantém:
- O que o Opus planejou
- Decisões arquiteturais
- Próximas features
- Bloqueadores

Atualizado por: OPUS
Lido por: SONNET
```

### DESENVOLVIMENTO.md
```
Mantém:
- Arquivos criados
- Código implementado
- Bugs conhecidos
- Próximos ajustes

Atualizado por: SONNET
Lido por: HAIKU
```

### TAREFAS.md
```
Mantém:
- Tarefas completadas por HAIKU
- Ajustes rápidos feitos
- Pequenas correções
- Próximas tarefas

Atualizado por: HAIKU
Lido por: OPUS
```

### SYNC.md
```
Mantém o estado ATUAL:
- Último chat usado
- O que foi feito
- O que fazer próximo
- Modelo recomendado

Atualizado por: Todos
Lido por: Todos antes de começar
```

---

## 🚀 Como Começar

### Passo 1: Abra Claude Code com gestao-saas
```bash
cd "C:\Users\NILTON TRADER\gestao-saas"
claude code .
```

### Passo 2: Novo Chat (primeira sessão com OPUS)
```
Você: "Vamos começar o SPRINT 1. Leia CLAUDE.md e SYNC.md primeiro"

Claude (Opus):
- Lê CLAUDE.md (contexto geral)
- Lê SYNC.md (estado atual)
- Pergunta: "Qual é o próximo passo?"
- Planeja tudo
- Atualiza PLANEJAMENTO.md
- Diz: "Próximo: Sonnet implementa isso"
```

### Passo 3: Novo Chat (SONNET para implementar)
```
Você: "Leia PLANEJAMENTO.md e implemente o que Opus planejou"

Claude (Sonnet):
- Lê PLANEJAMENTO.md
- Implementa o código
- Cria arquivos em src/backend/
- Atualiza DESENVOLVIMENTO.md
- Diz: "Próximo: Haiku faz ajustes rápidos"
```

### Passo 4: Novo Chat (HAIKU para ajustes)
```
Você: "Leia DESENVOLVIMENTO.md e faça ajustes rápidos"

Claude (Haiku):
- Lê DESENVOLVIMENTO.md
- Faz pequenas correções
- Atualiza TAREFAS.md
- Diz: "Pronto! Faça commit"
```

### Passo 5: Commit
```bash
git add .
git commit -m "feat: SPRINT 1 - Backend setup (Opus+Sonnet+Haiku)"
git push origin main
```

---

## 📝 Exemplo Prático: SPRINT 1 Backend

### OPUS Chat
```
Prompt: "Planeje a estrutura do backend Express.js + JWT"

Saída:
- Arquivo PLANEJAMENTO.md criado
- Estrutura definida
- Próximo: Sonnet implementa
```

### SONNET Chat
```
Prompt: "Leia PLANEJAMENTO.md e crie a estrutura Express.js em src/backend/"

Saída:
- Pasta src/backend/ criada
- package.json, tsconfig.json criados
- Routes, controllers, middleware estruturados
- DESENVOLVIMENTO.md atualizado
- Próximo: Haiku faz ajustes
```

### HAIKU Chat
```
Prompt: "Leia DESENVOLVIMENTO.md e adicione comentários ao código"

Saída:
- Comentários adicionados
- Nomes melhorados
- TAREFAS.md atualizado
- Pronto para commit!
```

---

## 🔑 Regras de Ouro

1. **SEMPRE leia os arquivos de sincronização** antes de começar um chat
2. **SEMPRE atualize o SYNC.md** ao final de cada chat
3. **Use CLAUDE.md como referência** do projeto
4. **Use STATUS.md para saber o status geral**
5. **Nunca perca contexto** - os arquivos são sua fonte da verdade

---

## 📊 Estrutura de Arquivos

```
gestao-saas/
├── CLAUDE.md              # Contexto geral (leia sempre)
├── STATUS.md              # Status do projeto
├── SYNC.md                # Estado atual dos chats 🔄 IMPORTANTE
├── PLANEJAMENTO.md        # Saída do OPUS
├── DESENVOLVIMENTO.md     # Saída do SONNET
├── TAREFAS.md             # Saída do HAIKU
├── PROGRESSO.md           # Tasks e sprints
├── DECISIONS.md           # Decisões arquiteturais
├── SETUP.md               # Como rodar
├── WORKFLOW.md            # Este arquivo
└── src/
    ├── backend/           # Código criado por SONNET
    └── frontend/
```

---

## 💡 Dicas

- **OPUS é caro** mas preciso: use pra decisões importantes
- **SONNET é equilibrado**: use pra maioria do código
- **HAIKU é rápido**: use pra ajustes, comentários, docs
- **Economize tokens**: sempre leia arquivos em vez de repetir

---

**Próximo passo:** Atualize SYNC.md e comece com um novo chat OPUS!
