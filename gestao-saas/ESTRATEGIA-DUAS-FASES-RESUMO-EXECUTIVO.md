# 📊 Estratégia de Duas Fases — Resumo Executivo

**Nexum Engenharia e Tecnologia** · Documento simplificado · 2026

---

## 1. A estratégia em síntese

| Aspecto | Fase 1 — Vitrine | Fase 2 — Contrato |
|---------|-----------------|------------------|
| **Objetivo** | Desenvolver rápido, demonstrar, vender | Operar com conformidade e SLA |
| **Foco** | Produto completo em infraestrutura barata | Conformidade total + responsabilidade legal |
| **Custo mensal** | ~R$ 350–550 | ~R$ 1.400–2.400 (todos os clientes) |
| **Tempo até produção** | Dias | 45 dias após assinatura |
| **Risco** | Baixo — é demo | Alto — órgão público depende disso |

**Princípio único:** Hoje economizamos tempo seguindo 11 regras que tornam a Fase 2 uma **troca de configuração**, não uma reescrita.

---

## 2. O que NÃO muda (90% do trabalho)

```
Frontend React/TypeScript
└─ Mantém-se idêntico em ambas as fases

API Node.js/TypeScript (apps/api)
├─ Regra de negócio
├─ Autenticação e autorização (RBAC)
├─ Auditoria (audit_log + tenant_id + RLS)
└─ Processos longos (pg-boss)
    → Todos implementados hoje na Fase 1

Banco PostgreSQL
├─ Schema versionado (migrations)
├─ Exclusão lógica (excluido_em, nunca DELETE)
├─ Multi-entidade (tenant_id)
├─ Row-Level Security (RLS)
└─ Trigger de auditoria
    → Todos implementados hoje na Fase 1

Integrações (PNCP, eSocial, SICONFI, TCE)
└─ Adapters em integrations/ — trocáveis por interface

Testes + CI/CD
└─ Rodam identicamente
```

**Leitura correta:** Não estamos construindo dois sistemas. Estamos construindo UM sistema que roda em hospedagem barata hoje e em hospedagem segura amanhã.

---

## 3. O que MUDA (infraestrutura + conformidade)

| Componente | Fase 1 | Fase 2 | Razão |
|------------|--------|--------|-------|
| **Frontend host** | Vercel | Nginx em container | Sob controle do órgão |
| **Banco** | Supabase (gerenciado) | PostgreSQL em nuvem nacional | Lei de soberania de dados |
| **Login** | Supabase Auth | Keycloak + gov.br | ICP-Brasil + integração federal |
| **Arquivos** | Supabase Storage | MinIO (S3-compatível) | On-premises, auditado |
| **Infraestrutura** | Vercel (fora do Brasil) | Docker Compose em nuvem/on-prem | Conformidade e SLA |
| **Backup** | Automático Supabase | Rotina própria com ata | Demonstração de contingência |
| **Monitoramento** | Vercel analytics | Stack próprio + alertas | Rastreabilidade operacional |

---

## 4. Conformidades e exigências que a Fase 2 resolve

### A. OBRIGATÓRIOS DO ÓRGÃO (Lei, ABNT, TCE, eSocial)

| Exigência | Status Fase 1 | Status Fase 2 | Quando resolve |
|-----------|--------------|---------------|---|
| **Rastreabilidade total** | ✅ Pronto | ✅ Operacional | Hoje — `audit_log` + trigger |
| **Segregação de funções** | ✅ Pronto | ✅ Auditável | Hoje — RBAC granular |
| **Exclusão sem perda de histórico** | ✅ Pronto | ✅ Comprovável | Hoje — soft-delete `excluido_em` |
| **Acessibilidade (eMAG/WCAG)** | ✅ Pronto | ✅ Auditada | Hoje — design system + CI |
| **Multi-entidade/UG** | ✅ Pronto | ✅ Isolada | Hoje — `tenant_id` + RLS |
| **LGPD (acesso, retenção, anonimização)** | ✅ Pronto | ✅ Rastreável | Hoje — log de acesso ao dado |
| **Integrações externas** | ✅ Pronto | ✅ Testada | Hoje — adapters + homolog |
| **Reprodutibilidade (ambiente = código)** | ✅ Pronto | ✅ Docker | Hoje — migrations + CI |
| | | | |
| **Hospedagem nacional** | ❌ Vercel (US) | ✅ Nuvem BR | Fase 2 — provisão infra |
| **SLA legal** | ❌ Hobby plan | ✅ Contratado | Fase 2 — contrato infra |
| **Backup com ata de teste** | ⚠️ Supabase | ✅ Documentado | Fase 2 — rotina + comprovação |
| **Login gov.br/ICP-Brasil** | ❌ Supabase Auth | ✅ Keycloak | Fase 2 — integração + certificado |
| **Transferência de dados ao fim** | ⚠️ Parcial | ✅ Garantida | Fase 2 — migrations + dump |

---

## 5. Ferramentas da Fase 1 vs Fase 2

### Fase 1 — Por quê não atendem para contrato

| Ferramenta | Função | Limitação | Impacto |
|------------|--------|-----------|--------|
| **Vercel** | Frontend hosting | Servidores nos EUA; sem SLA; sem controle do órgão | Viola soberania de dados |
| **Supabase Auth** | Login | Não integra gov.br; sem certificado ICP; sem MFA institucional | Não atende segurança |
| **Supabase Storage** | Arquivos | Não auditado para sigilo fiscal; sem rotina de backup testada | Não é aceito em licitação |
| **Supabase Postgres** | Banco | Hospedado em US; sem ata de continuidade; sem backup sob controle | Viola lei de dados |

**Motivo da mudança:** Não é tecnologia — Supabase é ótimo pra prototipar. O problema é que órgão público não pode depender de servidor fora do Brasil, e Vercel/Supabase não oferecem contrato de SLA com órgão público.

---

### Fase 2 — O que muda e por quê

| Componente | Fase 1 | Fase 2 | Ganho |
|-----------|--------|--------|-------|
| **Frontend Host** | Vercel | Nginx em container | ✅ Máquina dedicada, IP fixo, firewall sob controle |
| **Autenticação** | Supabase Auth | Keycloak | ✅ Integra gov.br, suporta ICP-Brasil, MFA institucional |
| **Banco** | Supabase PostgreSQL (US) | PostgreSQL gerenciado em nuvem BR | ✅ Dados no Brasil, backup sob controle, restauração auditada |
| **Arquivos** | Supabase Storage (S3 em US) | MinIO (S3-compatível local) | ✅ Sigilo fiscal, integração com ofício, auditória de acesso |
| **Orquestração** | Node.js no Vercel | Docker Compose | ✅ Reprodutível, portável, controlado |
| **CI/CD** | GitHub Actions → Vercel | GitHub Actions → Docker Registry | ✅ Mesmo pipeline, saída muda |
| **Monitoramento** | Vercel analytics | Prometheus + Grafana | ✅ Métricas locais, alertas customizados |

---

## 6. Ferramentas da Fase 2 — Stack completo

### Infraestrutura + Custo

#### A. Nuvem Nacional (Recomendado para contrato)

| Provedor | Serviço | Custo mensal | Características |
|----------|---------|-------------|---|
| **AWS/Azure/Google** (datacenters BR) | VM (t3.medium) | R$ 300–400 | CPU 2 cores, 4GB RAM, SSD |
| **AWS/Azure/Google** | PostgreSQL Gerenciado | R$ 200–350 | Multi-AZ, backup automático, 100GB |
| **AWS/Azure/Google** | Object Storage (MinIO na VM) | R$ 50–100 | Incluído na VM ou S3-compatível |
| **Domínio + DNS** | Route 53 / Azure DNS | R$ 30–50 | DNSSEC, failover |
| **TLS/Certificado** | Let's Encrypt (automático) | R$ 0 | Renovação automática via Certbot |
| **Backup externo** | S3/GCS em outra região | R$ 50–100 | Redundância geográfica |
| **Sub-total mensal** | | **R$ 630–1.000** | Escalável com uso |

#### B. On-Premises (Se órgão fornece servidor)

| Item | Custo inicial | Custo mensal | Características |
|------|---------------|-------------|---|
| **Hardware** (fornecido pelo órgão) | — | — | Não contabilizamos |
| **Docker Compose** | R$ 0 | R$ 0 | Open-source |
| **PostgreSQL** | R$ 0 | R$ 0 | Open-source |
| **Keycloak** | R$ 0 | R$ 0 | Open-source |
| **MinIO** | R$ 0 | R$ 0 | Open-source |
| **Monitoramento (Prometheus)** | R$ 0 | R$ 0 | Open-source |
| **Sub-total mensal** | **R$ 0** | **R$ 0** | Se hardware já existe |

---

## 7. Custos completos — Fase 2

### Cenário A: Nuvem Nacional + 5 órgãos clientes

```
INFRAESTRUTURA (custos fixos, compartilhados entre clientes)
├─ Nuvem (VM + BD + storage)          R$ 630–1.000/mês
├─ Backup externo                     R$ 100/mês
├─ Certificado TLS                    R$ 0 (Let's Encrypt)
├─ Monitoramento (Prometheus/Grafana) R$ 0 (on-premise)
└─ Subtotal                           R$ 730–1.100/mês

OPERAÇÃO (custos variáveis por cliente)
├─ Suporte L1/L2 (pessoal)            R$ 500/cliente/mês
├─ Backup + rotina de teste           R$ 150/cliente/mês
├─ Treinamento inicial                R$ 2.000/cliente (one-time)
└─ Subtotal                           R$ 650/cliente/mês

CUSTO POR CLIENTE (5 órgãos)
├─ Infraestrutura alocada             R$ 146–220/mês (1/5 do fixo)
├─ Operação dedicada                  R$ 650/mês
└─ TOTAL MENSAL                       R$ 796–870 por cliente

FATURAMENTO RECOMENDADO               R$ 1.200–1.500 por cliente/mês
                                      (margem de 40–45%)
```

### Cenário B: On-Premises (Servidor do órgão)

```
INFRAESTRUTURA                        R$ 0/mês (hardware do órgão)
OPERAÇÃO
├─ Suporte L1/L2                      R$ 500/mês
├─ Backup + rotina                    R$ 150/mês
├─ Monitoramento remoto               R$ 100/mês
└─ Subtotal                           R$ 750/mês

CUSTO TOTAL NEXUM                     R$ 750/mês
FATURAMENTO (SLA + suporte)           R$ 1.000–1.200/mês
```

---

## 8. As 11 regras que fazem a Fase 2 acontecer em 45 dias

Se uma regra for quebrada "só nessa tela", são 5–7 dias de retrabalho na Fase 2:

1. ✅ **Schema só por migration** — sem clicks no painel
2. ✅ **Frontend → API → Banco** — nunca frontend → banco direto
3. ✅ **`service_role` só no servidor** — jamais no código ou build
4. ✅ **Tabelas com audit columns** — `id`, `tenant_id`, `criado_em`, `criado_por`, `atualizado_em`, `atualizado_por`, `excluido_em`
5. ✅ **Tabela `usuario` própria** — não `auth.users` do Supabase
6. ✅ **RLS com `app_tenant_id()`** — não `auth.uid()`
7. ✅ **Zero regra de negócio em Edge Function** — procesos longos em `pg-boss`
8. ✅ **Storage só por interface** — dois adapters (Supabase hoje, MinIO depois)
9. ✅ **Dependência = roda offline** — sem chamadas para APIs externas na inicialização
10. ✅ **Toda escrita com auditoria** — `SET LOCAL` + `audit_log` com `usuario_id` identificado
11. ✅ **PR = code + test + docs** — documentação no mesmo commit da feature

---

## 9. Runbook: o que fazer quando ganhar o contrato

**Prazo: 45 dias entre assinatura e produção.**

### Semana 1: Preparação (D-0 a D+7)
- [ ] Certificado e-CNPJ A1 (ICP-Brasil) solicitado
- [ ] Credenciamento em homolog de TCE, PNCP, eSocial
- [ ] Contrato com nuvem nacional + região definida
- [ ] VM + PostgreSQL + MinIO provisionados

### Semana 2: Troca de componentes (D+8 a D+15)
- [ ] Keycloak subido; usuários migrados (`provedor_id` + senha nova)
- [ ] MinIO operacional; arquivos copiados; implementação de storage trocada
- [ ] API + worker conectados ao novo banco
- [ ] Testes rodando contra ambiente novo

### Semana 3: Dados + corte (D+16 a D+25)
- [ ] Ensaios de migração (2×) em homolog, cronometrados
- [ ] Rollback testado
- [ ] Corte executado na janela combinada com órgão
- [ ] 72h de monitoramento intenso

### Semana 4–6: Conformidade + entrega (D+26 a D+45)
- [ ] Backup + ata de restauração
- [ ] Monitoramento + alertas ativos
- [ ] Manual técnico + dicionário de dados
- [ ] Treinamento + termo de aceite

**Crítico:** Não provisionar infraestrutura Fase 2 antes de assinar contrato.

---

## 10. Resumo: por que essa estratégia funciona

| Pergunta | Resposta |
|----------|----------|
| **Fase 1 é descartável?** | Não — é 90% do sistema. Roda numa hospedagem barata. |
| **Por quê Supabase na Fase 1?** | Rápido de prototipar, sem DevOps, sem custo fixo. Perfeito pra vender. |
| **Por quê Keycloak na Fase 2?** | Integra gov.br + ICP-Brasil. Supabase Auth não faz isso. |
| **Por quê MinIO na Fase 2?** | Sigilo fiscal, auditória de acesso, LGPD. Supabase Storage é externo. |
| **Quanto custa migrar?** | Zero em código. Custos são infraestrutura (45 dias de DevOps). |
| **Preciso reescrever?** | Se as 11 regras foram seguidas: não. Se não: 2–4 semanas de retrabalho. |
| **E se ganharmos 3 contratos ao mesmo tempo?** | Infraestrutura compartilhada. Operação por cliente. Margem aumenta com volume. |

---

## 11. Passo a passo prático — Como fazer a Fase 2

### Pré-requisitos (antes de começar)
1. **Contrato assinado** com o órgão público
2. **Certificado e-CNPJ A1** (ICP-Brasil) — solicitado na receita federal (prazo: 15–20 dias)
3. **Acesso credenciado** aos homolog de TCE, PNCP, eSocial (pedidos ao órgão)
4. **Decisão de hospedagem:** nuvem nacional ou on-premises (seu servidor)

### Fase 2A: Infraestrutura (Semana 1–2)

#### Passo 1: Provisionar ambiente na nuvem (ou on-premises)

**Se nuvem nacional:**
```bash
# Escolher provedor (AWS, Azure, Google Cloud)
# Criar VM t3.medium (2 cores, 4GB RAM, 100GB SSD)
# Criar RDS PostgreSQL (Multi-AZ, 100GB, backup automático)
# Criar objeto storage (S3 ou equivalente)
# Anotar IPs, connection strings, credenciais
```

**Se on-premises:**
```bash
# Usar servidor próprio da Nexum
# CPU: mínimo 4 cores
# RAM: mínimo 8GB
# Disco: mínimo 200GB
# Linux (Ubuntu 20.04 LTS ou CentOS 8)
# Docker + Docker Compose já instalados
```

#### Passo 2: Instalar Docker + Docker Compose
```bash
# Em qualquer máquina Linux
curl -fsSL https://get.docker.com | sh
docker-compose --version  # confirmar instalação
```

#### Passo 3: Criar arquivo `docker-compose.yml` com a stack

Componentes a subir (todos em container):
- **Nginx** (front + proxy reverso)
- **Node.js** (API + worker)
- **PostgreSQL** (banco de dados)
- **Keycloak** (autenticação)
- **MinIO** (arquivos)
- **Prometheus** (monitoramento)
- **Grafana** (dashboards)

Arquivo modelo (salvar em `/srv/docker-compose.yml`):
```yaml
version: '3.8'
services:
  nginx:
    image: nginx:latest
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./certs:/etc/nginx/certs:ro
    depends_on:
      - api

  api:
    build: ./apps/api
    environment:
      DATABASE_URL: postgresql://app:senha@db:5432/sistema
      KEYCLOAK_URL: http://keycloak:8080
      MINIO_ENDPOINT: http://minio:9000
      NODE_ENV: production
    depends_on:
      - db
      - keycloak
      - minio

  db:
    image: postgres:15
    environment:
      POSTGRES_DB: sistema
      POSTGRES_USER: app
      POSTGRES_PASSWORD: senha_forte_aqui
    volumes:
      - postgres_data:/var/lib/postgresql/data
    command:
      - "-c"
      - "shared_preload_libraries=pg_stat_statements"

  keycloak:
    image: keycloak/keycloak:latest
    environment:
      KC_DB: postgres
      KC_DB_URL: jdbc:postgresql://db:5432/keycloak
      KC_DB_USERNAME: keycloak
      KC_DB_PASSWORD: senha_keycloak
      KC_ADMIN: admin
      KC_ADMIN_PASSWORD: senha_admin
    ports:
      - "8080:8080"

  minio:
    image: minio/minio:latest
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: senha_minio_forte
    volumes:
      - minio_data:/data
    command: minio server /data
    ports:
      - "9000:9000"

  prometheus:
    image: prom/prometheus:latest
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml:ro
      - prometheus_data:/prometheus
    ports:
      - "9090:9090"

  grafana:
    image: grafana/grafana:latest
    environment:
      GF_SECURITY_ADMIN_PASSWORD: senha_grafana
    ports:
      - "3000:3000"
    depends_on:
      - prometheus

volumes:
  postgres_data:
  minio_data:
  prometheus_data:
```

#### Passo 4: Subir a stack
```bash
cd /srv
docker-compose up -d
# Aguarde 2–3 min enquanto os containers iniciam
docker-compose logs -f api  # conferir se API subiu sem erro
```

#### Passo 5: Gerar certificado TLS
```bash
# Usar Let's Encrypt + Certbot (gratuito, automático)
apt-get install certbot python3-certbot-nginx
certbot certonly --standalone -d seu-dominio.com.br
# Certificado fica em /etc/letsencrypt/live/
# Copiar pra /srv/certs/
# Certbot renova automaticamente a cada 90 dias
```

---

### Fase 2B: Migração de dados (Semana 2–3)

#### Passo 6: Criar banco novo vazio

Aqui roda **TODAS** as migrations, do zero, na Fase 2:
```bash
# Conectar ao PostgreSQL novo
psql -h novo-servidor.com -U app -d sistema

# Executar arquivo de schema
\i 0000_schema.sql
\i 0001_usuarios.sql
\i 0002_auditoria.sql
# ... todas as migrations, em ordem
```

#### Passo 7: Migrar usuários pra Keycloak

Supabase Auth → Keycloak (1 hora de script):
```bash
# Script de migração (pseudocódigo)
SELECT id, email, senha_hash FROM auth.users;
# Para cada usuário:
#   1. Criar no Keycloak via API
#   2. Gravar o ID do Keycloak em usuario.provedor_id
#   3. Resetar senha (usuário recebe e-mail de redefinição)
```

#### Passo 8: Copiar arquivos pra MinIO

Supabase Storage → MinIO (15 min por GB):
```bash
# Baixar tudo do Supabase
aws s3 sync s3://supabase-bucket ./arquivos

# Subir pra MinIO
mc alias set minio http://novo-servidor:9000 minioadmin senha_minio
mc cp -r ./arquivos minio/sistema/
```

#### Passo 9: Testar migração (2 vezes)

Ensaio 1 (Terça):
```bash
# Restaurar dump do Supabase em homolog (nova máquina)
# Rodar API contra homolog
# Testar 10 fluxos críticos
# Cronometrar: tudo isso leva ~2 horas
# Anotar: tempo de corte esperado = 2h30min
```

Ensaio 2 (Quinta):
```bash
# Repetir tudo. Desta vez, reduzir pra 1h30min
# Treinar a equipe de corte
```

#### Passo 10: Executar corte (Sábado, madrugada)

Janela: 2–4 horas (órgão aprovado):
```bash
# 1. Parar API Fase 1 (Vercel) — downtime começa
# 2. Dump final de dados do Supabase (5 min)
# 3. Restaurar em PostgreSQL novo (10 min)
# 4. Copiar arquivos finais MinIO (5 min)
# 5. Subir API Fase 2 apontando pro novo BD
# 6. DNS mudar: seu-dominio.com.br → novo servidor
# 7. Testar login + uma transação
# 8. Monitora 72 horas — qualquer erro, rollback
```

---

### Fase 2C: Conformidade operacional (Semana 4–6)

#### Passo 11: Rotina de backup com ata

Diariamente, 23h:
```bash
#!/bin/bash
# backup.sh
DATA=$(date +%Y%m%d)
DESTINO="/backup/postgresql_$DATA.dump"

pg_dump -h db -U app sistema | gzip > $DESTINO
aws s3 cp $DESTINO s3://backup-nacional/  # outra região

# Teste de restauração (1× por semana)
pg_restore -h db_test -U app $DESTINO
echo "✅ Backup testado em $DATA" | mail -s "Ata de backup" devops@nexum.com
```

Guardar ata assinada pelo órgão: "Restauração de 15 de fevereiro de 2027 executada com sucesso".

#### Passo 12: Monitoramento + alertas

Prometheus já está rodando (passo 6). Criar alerts:
```yaml
# prometheus.yml
alert:
  - alert: PGComo está down
    expr: pg_up == 0
    for: 5m
    action: enviar Slack p/ DevOps
    
  - alert: Disco cheio
    expr: node_filesystem_avail_bytes < (1024 * 1024 * 1024)  # < 1GB
    for: 1h
    action: aumentar disco
```

Grafana mostra:
- CPU, RAM, disco (hourly)
- Requisições HTTP (tempo resposta)
- Erros da API (por endpoint)
- Backup status (última execução)

#### Passo 13: Documentação final

Gerar e entregar ao órgão:
- **Manual técnico**: como subir, desligar, restaurar backup
- **Dicionário de dados**: tabelas + colunas + significado
- **DER** (Diagrama Entidade-Relacionamento)
- **Runbook de incidentes**: o que fazer se X falhar

---

## 12. Lista de ferramentas + licenças (Fase 2)

| Ferramenta | Função | Licença | Custo | Comentário |
|-----------|--------|---------|-------|-----------|
| **Docker** | Orquestração containers | Open-source (Apache 2.0) | R$ 0 | Free forever |
| **Docker Compose** | Orquestração multi-container | Open-source (Apache 2.0) | R$ 0 | Incluído no Docker |
| **PostgreSQL** | Banco de dados | Open-source (PostgreSQL) | R$ 0 | Roda em qualquer VM |
| **Keycloak** | Autenticação + gov.br | Open-source (Apache 2.0) | R$ 0 | Red Hat mantém |
| **MinIO** | Armazenamento de arquivos | Open-source (AGPL v3) | R$ 0 | S3-compatível |
| **Nginx** | Reverse proxy + TLS | Open-source (BSD) | R$ 0 | Web server padrão |
| **Prometheus** | Coleta de métricas | Open-source (Apache 2.0) | R$ 0 | CNCF-endorsed |
| **Grafana** | Dashboard de métricas | Open-source (AGPL v3) | R$ 0 | Visualização |
| **Certbot** | Certificado TLS automático | Open-source (Apache 2.0) | R$ 0 | Let's Encrypt |
| **pg-boss** | Fila de processos longos | Open-source (MIT) | R$ 0 | Node.js worker |
| **Git + GitHub Actions** | Versionamento + CI | GitHub Free (público) | R$ 0 | Privado é pago (já que é seu) |
| | | | | |
| **AWS/Azure/Google** (VM) | Hospedagem da stack | SaaS pago | R$ 300–400 | Per-month, by GB |
| **AWS/Azure/Google** (RDS) | PostgreSQL gerenciado | SaaS pago | R$ 200–350 | Backup automático |
| **AWS/Azure/Google** (Backup) | Redundância geográfica | SaaS pago | R$ 50–100 | Outra região/provider |
| **Domínio + DNS** | seu-dominio.com.br | SaaS pago | R$ 30–100 | Registro + DNSSEC |

**Total 100% open-source? Sim.** Exceto por hospedagem (necessária) e domínio, tudo que roda é gratuito.

---

## 13. Redução de custos com recursos próprios da Nexum — Estratégia de Controle Total

### A. A ideia central

Em vez de pagar nuvem, a Nexum investir em **seu próprio data center** (ou colocation), rodando a infraestrutura de todos os clientes lá. Resultado:

- ✅ **Controle total** — você dono dos dados, da máquina, das backups
- ✅ **Custo marginal baixo** — um servidor roda 5–10 clientes simultaneamente
- ✅ **Faturamento alto** — cobra R$ 1.200/mês por cliente, gasta R$ 100/mês em infra
- ✅ **Conformidade forte** — dados no seu prédio, auditoria na sua mão

### B. Investimento inicial (cenário realista)

| Item | Custo | Amortização |
|------|-------|-------------|
| **1 servidor dedicado** (CPU 16 cores, RAM 32GB, 1TB SSD) | R$ 15.000 | 60 meses |
| **Colocation** (rack + energia + conectividade) | R$ 2.000/mês | — |
| **Backup em S3/Google Cloud** (redundância geo) | R$ 200/mês | — |
| **Conexão dedicada** (100Mbps simétrica) | R$ 3.000/mês | — |
| **Setup inicial** (network, cooling, patch) | R$ 5.000 | 60 meses |
| **Pessoal DevOps** (1 person 20h/sem) | R$ 8.000/mês | — |
| | | |
| **CUSTO MENSAL FIXO** | **R$ 13.200** | — |
| **Custo por cliente (10 clientes)** | **R$ 1.320/mês** | — |

### C. Modelo de faturamento com seu próprio data center

```
CENÁRIO: 10 órgãos públicos usando a Nexum

CUSTOS FIXOS (infraestrutura compartilhada)
├─ Colocation                           R$ 2.000/mês
├─ Conectividade                        R$ 3.000/mês
├─ Backup geo-redundante                R$ 200/mês
├─ Amortização servidor/hardware        R$ 250/mês (R$ 15k ÷ 60 meses)
└─ Subtotal FIXO                        R$ 5.450/mês

CUSTOS VARIÁVEIS (por cliente)
├─ Suporte L1/L2                        R$ 400/mês
├─ Backup + rotina de teste             R$ 150/mês
├─ Monitoramento + alertas               R$ 50/mês
└─ Subtotal VARIÁVEL                    R$ 600/cliente/mês

CUSTO TOTAL (10 CLIENTES)
├─ Fixo                                 R$ 5.450/mês
├─ Variável (10 × R$ 600)               R$ 6.000/mês
└─ TOTAL NEXUM                          R$ 11.450/mês (R$ 1.145 por cliente)

FATURAMENTO
├─ R$ 1.500/mês por cliente
├─ 10 clientes × R$ 1.500               R$ 15.000/mês
└─ LUCRO BRUTO                          R$ 3.550/mês (24%)

ESCALA (20 CLIENTES)
├─ Custos fixos (compartilhados)        R$ 5.450/mês (R$ 272 por cliente)
├─ Variáveis (20 × R$ 600)              R$ 12.000/mês
├─ TOTAL NEXUM                          R$ 17.450/mês (R$ 872 por cliente)
├─ Faturamento (20 × R$ 1.500)          R$ 30.000/mês
└─ LUCRO BRUTO                          R$ 12.550/mês (42%)
```

### D. Vantagens dessa estratégia vs nuvem

| Aspecto | Nuvem (AWS/Azure) | Seu data center |
|--------|------------------|-----------------|
| **Custo por cliente** | R$ 800–1.000 | R$ 600 (em escala) |
| **Controle de dados** | Compartilhado (Amazon) | 100% você |
| **Compliance** | Difícil (contas separadas) | Fácil (um servidor) |
| **Escalabilidade** | Paga conforme usa | Paga upfront, mas usa mais |
| **Lucro marginal** | 40–45% | 60–70% (em escala) |
| **Tempo de setup** | 1 dia | 2 semanas |
| **Portabilidade** | Presa ao provedor | Portátil (Docker) |

### E. Roadmap: como começar com seu próprio data center

#### Fase 0: Hoje (com nuvem)
- Continua usando nuvem para Fase 1 + primeiros clientes
- Custo: ~R$ 800/cliente/mês

#### Fase 1 (Mês 1–3): Planejamento
- Decidir local (seu prédio? colocation?)
- Orçar servidor (16 cores, 32GB, 1TB SSD)
- Contratar colocation + conectividade
- Preparar rack, cooling, power redundancy

#### Fase 2 (Mês 4): Setup
- Receber servidor, montar em colocation
- Instalar Linux + Docker + stack completa
- Setup Prometheus + backups geo-redundantes
- Testar com um cliente piloto (migração simulada)

#### Fase 3 (Mês 5+): Migração de nuvem → seu data center
- Cliente 1 + Cliente 2: já estão em seu data center
- Cliente 3–10: ganhar tração, amortizar investimento
- Lucro marginal sobe de 40% → 65% a partir do 5º cliente

### F. ROI (Retorno sobre investimento)

```
Investimento inicial: R$ 20.000 (servidor + setup)

Economia mensal vs nuvem (5 clientes no seu DC)
├─ Nuvem custaria: 5 × R$ 1.000 = R$ 5.000/mês
├─ Seu DC custa:   R$ 9.000/mês fixo ÷ 5 = R$ 1.800/mês
├─ Economia/mês:   R$ 3.200
└─ Payback:        R$ 20.000 ÷ R$ 3.200 = 6.25 meses

Com 10 clientes:
├─ Nuvem: 10 × R$ 1.000 = R$ 10.000/mês
├─ Seu DC: R$ 11.450/mês (inclui suporte)
├─ Economia/mês: R$ 0 (mesma coisa, mas com controle)
├─ MAS: Lucro sobe porque cobra R$ 1.500 e gasta R$ 1.145
├─ Lucro: R$ 3.550/mês (vs R$ 2.500 em nuvem)
└─ Vantagem: +42% de margem + controle total
```

### G. Decisão recomendada

**Para agora (Fase 1):** Continue com nuvem (Vercel + Supabase). Simples, rápido, sem overhead.

**Para depois (quando tiver 3+ contratos):** Investir seu próprio servidor em colocation. Payback em 6 meses, lucro 65% dali pra frente. Dados completamente seus.

---

## 14. Resumo final: do que você precisa saber

### Você não precisa entender tudo isso pra executar

A Nexum vai ter:
- 1 **DevOps/SRE** que cuida de infraestrutura (seu data center, backups, monitoramento)
- 2–3 **Desenvolvedores** que mantêm a API (features, bugfixes, conformidade)
- 1 **Pessoa de suporte** que atende os clientes (L1/L2)

Você cuida de:
- ✅ Vendas (qual órgão, quando, por quanto)
- ✅ Conformidade legal (contrato, SLA, responsabilidade)
- ✅ Decisões de infraestrutura (nuvem vs seu DC, investimento)

### O documento "Como fazer a Fase 2" que adicionei acima

Se um desenvolvedor novo entrar, ou você contratar um DevOps, esse documento é o manual: "aqui está o passo a passo, faça isso".

### Próximas ações

1. **Ganhe um contrato** (fase 1 pronta)
2. **Semana 1**: Provisionar infraestrutura (nuvem ou seu servidor)
3. **Semana 2–3**: Rodar os passos 6–10 (migração de dados)
4. **Semana 4–6**: Conformidade + backup + documentação
5. **Pronto**: O órgão liga e usa — você recebe mensal

---

*Documento vivo — atualizado conforme novos contratos e lições aprendidas.*
