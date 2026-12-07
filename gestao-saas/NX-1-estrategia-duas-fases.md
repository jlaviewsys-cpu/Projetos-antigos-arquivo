# NX-1 — Estratégia de Desenvolvimento em Duas Fases

**Nexum Engenharia e Tecnologia** · Versão 1.0 · 28/07/2026
**Para quem:** os sócios **e toda sessão de desenvolvimento com IA**. Este documento vive no
repositório e é lido no início de qualquer sessão, junto com o `CLAUDE.md`.

---

## 1. A estratégia em uma frase

> **Desenvolver rápido e barato na Fase 1, seguindo um conjunto de regras que transforma a
> Fase 2 numa troca de configuração — e não numa reescrita.**

A tentação natural é escolher entre "rápido agora" e "correto depois". A estratégia das duas
fases existe porque essa escolha é falsa: o que torna a migração cara não é a hospedagem, é o
**acoplamento** — regra de negócio espalhada na tela, banco que só existe no painel, código que
só funciona dentro de um fornecedor.

**Princípio único do documento:**
> **Nada do que economiza tempo hoje pode custar reescrita amanhã.**

Se uma decisão da Fase 1 for reversível por variável de ambiente, ela é permitida. Se exigir
mexer no código de negócio, é proibida — mesmo que seja mais rápida hoje.

---

## 2. As duas fases

| | **FASE 1 — Vitrine** | **FASE 2 — Contrato** |
|---|---|---|
| **Objetivo** | Produto completo, demonstrável, barato | Conformidade total, SLA, entrega ao órgão |
| **Quando** | Agora, até assinar o primeiro contrato | A partir da assinatura |
| **Hospedagem do front** | Vercel | Nginx em container |
| **Banco** | Supabase (PostgreSQL gerenciado) | PostgreSQL gerenciado em nuvem nacional |
| **Autenticação** | Supabase Auth | Keycloak |
| **Arquivos** | Supabase Storage | MinIO |
| **API** | `apps/api` em Node/TS | **a mesma**, em container |
| **Processos longos** | Worker + pg-boss | **o mesmo**, em container |
| **Versionamento / CI** | GitHub + Actions | **o mesmo** |
| **Custo mensal** | ~R$ 350–550 | ~R$ 1.400–2.400 (todos os clientes juntos) |
| **Serve para** | Desenvolver, demonstrar, vender | Operar contrato com SLA e responsabilidade |

**Leitura correta desta tabela:** a Fase 1 não é um protótipo descartável. É **o mesmo sistema**,
rodando em infraestrutura mais barata. A Fase 2 troca a casa, não o morador.

---

## 3. O que NÃO muda entre as fases

Isto é aproximadamente 90% do sistema, e é onde está todo o esforço de desenvolvimento:

- Todo o front-end
- Toda a `apps/api` e a regra de negócio
- O schema do banco e todas as migrations
- `tenant_id`, RLS, `audit_log`, RBAC, exclusão lógica
- Contratos de tipos em `packages/types`
- Adapters de integração em `integrations/`
- Testes automatizados e pipeline de CI

**Se as regras da seção 4 forem respeitadas, a Fase 2 consiste em: provisionar servidores,
restaurar o banco, trocar variáveis de ambiente, apontar o DNS.** Nada de código de negócio
é tocado.

---

## 4. As 11 regras invioláveis da Fase 1

**Esta é a seção mais importante do documento.** Uma regra quebrada "só nessa tela" é uma
semana de retrabalho na Fase 2.

| # | Regra | Por quê |
|---|---|---|
| **R1** | **Nenhuma alteração de schema pelo painel do Supabase.** Toda mudança é uma migration `.sql` numerada, commitada e aplicada por comando | Sem isso, o banco não pode ser recriado em outro servidor — a Fase 2 se torna impossível |
| **R2** | **O front nunca fala com o banco.** Só com a `apps/api` | É o que permite trocar o banco de lugar sem tocar nas telas |
| **R3** | **A chave `service_role` só existe no servidor.** Nunca em código, variável ou build do front | Exposta, dá acesso total ao banco ignorando RLS |
| **R4** | **Toda tabela de negócio nasce com:** `id`, `tenant_id`, `criado_em`, `criado_por`, `atualizado_em`, `atualizado_por`, `excluido_em` | Adicionar `tenant_id` depois é reescrever o sistema |
| **R5** | **Nenhuma referência a `auth.users`.** Use a tabela `usuario` própria, com coluna `provedor_id` para o id externo | É o único ponto que amarra o sistema ao login do Supabase |
| **R6** | **Policies com `current_setting('app.tenant_id')`**, nunca `auth.uid()` | `auth.uid()` não existe fora do Supabase |
| **R7** | **Nenhuma regra de negócio em Edge Function.** Processo longo (folha, relatório, migração, envio externo) vai para fila `pg-boss` executada por worker | Edge Functions não existem na Fase 2, e funções serverless estouram o tempo |
| **R8** | **Arquivo só entra e sai pela interface de storage da API**, com duas implementações (Supabase hoje, MinIO depois). Nenhum módulo chama o provedor direto | Troca de provedor vira uma linha de configuração |
| **R9** | **Antes de aceitar qualquer dependência nova, responda: "isto roda no servidor do órgão, sem internet para fora?"** Se não, só entra atrás de uma interface | Uma exceção hoje é a reescrita de dois anos |
| **R10** | **Toda escrita roda em transação com `SET LOCAL app.usuario_id`, `app.tenant_id` e `app.ip`, e gera `audit_log`** | Auditoria sem usuário identificado não vale como controle |
| **R11** | **Migration, teste e documentação entram no mesmo PR do módulo** | Documentação deixada para o fim nunca é escrita — e é item pontuado em edital |

> **Nota de convenção deste repositório:** o código usa nomenclatura em português
> (`criado_em`, `criado_por`, `excluido_em`) em vez do inglês citado na versão original do
> documento (`created_at`, `created_by`, `deleted_at`). A regra é a mesma; muda só o idioma,
> para manter consistência com o schema que já existe.

---

## 5. Como o sistema tem que ficar para atender 100% às exigências

```
Navegador → React + TS + Design System
                    ↓  HTTPS
              Nginx + TLS                        [MUDA: era Vercel]
                    ↓
    apps/api → Node + TypeScript (monólito modular)   [NÃO MUDA]
    autenticação · autorização · regra de negócio · auditoria
                    ↓
    integrations/ → adapters PNCP, SICONFI, TCE, eSocial  [NÃO MUDA]
    worker pg-boss → processos longos                     [NÃO MUDA]
                    ↓  connection string              [MUDA: só a variável]
    PostgreSQL → tenant_id · RLS · audit_log · migrations [NÃO MUDA]

    Identidade: Keycloak    [MUDA: era Supabase Auth]
    Arquivos:   MinIO       [MUDA: era Supabase Storage]
    Tudo empacotado em Docker Compose, em nuvem nacional ou no órgão
```

**Exigências atendidas e onde:**

| Exigência do órgão | Atendida por | Fase |
|---|---|---|
| Rastreabilidade e auditoria | `audit_log` + trigger + tela de consulta | 1 |
| Multi-entidade / unidade gestora | `tenant_id` + RLS | 1 |
| Segregação de funções | RBAC granular administrável pelo órgão | 1 |
| Exclusão sem perda de histórico | Exclusão lógica; `DELETE` revogado | 1 |
| LGPD (acesso, retenção, anonimização) | Log de acesso a dado pessoal + política | 1 |
| Acessibilidade (eMAG/WCAG) | Design System + auditoria no CI | 1 |
| Integrações externas | Adapters em `integrations/` | 1 |
| Reprodutibilidade do ambiente | Migrations versionadas + CI | 1 |
| Hospedagem nacional / on-premises | Docker + nuvem nacional | 2 |
| SLA e disponibilidade | Infraestrutura própria + monitoramento | 2 |
| Backup com restauração testada | Rotina + ata de teste | 2 |
| Login gov.br / ICP-Brasil | Keycloak + certificado e-CNPJ A1 | 2 |
| Transferência da base ao fim do contrato | Migrations + Docker + dicionário de dados | 2 |

**A maior parte da conformidade é resolvida na Fase 1.** A Fase 2 resolve infraestrutura e SLA
— não conformidade funcional. Quem inverte essa ordem chega no contrato com um sistema
hospedado corretamente e reprovado no conteúdo.

---

## 6. Runbook: o que fazer quando ganhar o contrato

Prazo-alvo: **45 dias** entre a assinatura e o sistema em produção no ambiente definitivo.

### D-0 — Assim que houver convocação (antes mesmo de assinar)

- [ ] Certificado digital **e-CNPJ A1** (ICP-Brasil) — necessário para eSocial e assinaturas
- [ ] Contas e credenciamento nos ambientes de homologação externos (TCE, PNCP, eSocial)
- [ ] Contrato com o provedor de nuvem nacional e definição da região
- [ ] Leitura do contrato: SLA, prazo de implantação, exigência de hospedagem, suporte, treinamento
- [ ] Definir com o órgão a janela de corte e o responsável técnico do lado deles

### D+1 a D+7 — Infraestrutura

- [ ] Provisionar VM da aplicação, PostgreSQL gerenciado e object storage
- [ ] Subir a stack via `docker-compose`, aplicar migrations em banco limpo
- [ ] DNS, certificado TLS, firewall e acesso restrito ao banco (rede privada)
- [ ] Subir o ambiente de **homologação** junto — não depois

### D+8 a D+15 — Troca dos componentes

- [ ] Subir Keycloak; migrar usuários preenchendo `provedor_id` (só isso, porque a R5 foi seguida)
- [ ] Subir MinIO; copiar arquivos; trocar a implementação da interface de storage
- [ ] Trocar a connection string da API para o novo banco
- [ ] Rodar a suíte de testes contra o ambiente novo

### D+16 a D+25 — Dados e corte

- [ ] Ensaiar a migração de dados **duas vezes** em homologação, cronometrando
- [ ] Documentar o procedimento de corte e o de retorno (rollback)
- [ ] Executar o corte na janela combinada
- [ ] Monitorar 72 horas com atenção redobrada

### D+26 a D+35 — Conformidade operacional

- [ ] Rotina de backup ativa **e teste de restauração executado, com ata**
- [ ] Monitoramento, alertas e relatório de disponibilidade
- [ ] Política de senha, MFA administrativo, expiração de sessão
- [ ] Revisão final de acessibilidade e de LGPD em produção

### D+36 a D+45 — Entrega formal

- [ ] Manual do usuário, manual técnico, dicionário de dados e DER atualizados
- [ ] Treinamento dos usuários do órgão, com lista de presença
- [ ] Plano de suporte com níveis e prazos acordados
- [ ] Termo de aceite assinado

---

## 7. Os cinco erros que anulam esta estratégia

1. **"Só nessa tela eu chamo o Supabase direto."** É sempre assim que começa. Cada exceção
   vira um dia de retrabalho na Fase 2
2. **Criar tabela pelo painel "só dessa vez".** O banco deixa de ser reproduzível e o item
   mais crítico do plano se perde silenciosamente
3. **Subir a infraestrutura da Fase 2 antes de ter contrato.** Queima caixa sem necessidade
4. **Deixar documentação e conformidade para o fim.** São itens pontuados; produzidos na
   véspera, saem ruins e custam nota
5. **Migrar dados no dia do corte sem ensaio.** Ensaie duas vezes em homologação,
   cronometrando. É o único item do runbook sem segunda chance

---

*Documento vivo. Versionado no repositório junto com o código. Toda sessão de desenvolvimento
começa lendo `CLAUDE.md`, `STATUS.md` e este arquivo.*
