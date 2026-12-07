# 🎯 PLANO DA PROVA DE CONCEITO — SPPREV Pregão 90011/2026

> **ESTE É O NORTE DO PROJETO.** Qualquer sessão (sua ou do sócio, Claude Code ou chat) deve ler
> este arquivo ANTES de qualquer outro. Ele substitui o planejamento antigo baseado em "MVP genérico".

**Alvo único:** passar na **Prova de Conceito** da SPPREV.
**Data da apresentação:** **06/08/2026** (~4 semanas a partir de 08/07/2026).
**Regra de aprovação:** item 7.1 do Anexo I-E — **atendimento INTEGRAL**. Cada requisito é binário
(**Aderente / Não aderente**). **Um único "Não aderente" reprova tudo** e chama o 2º colocado.
**Oportunidade:** única (item 3.17). Sem segunda chance.

---

## 1. O que realmente está sendo avaliado

O instrumento **único e vinculante** da avaliação é a **Matriz de Requisitos (Anexo I-E)** — **42 requisitos (R01–R42)**.
**NÃO é o Anexo I-D inteiro** (esse é o contrato, horizonte pós-PoC). Para 06/08, só importam estes 42 cenários.

### Métodos de comprovação (definidos na Matriz)
- **T — Teste Prático (35 itens):** execução ao vivo. **A cláusula 5.5 proíbe scripts pré-configurados e
  bases pré-alimentadas.** A Comissão entrega os dados (XML/OFX/CSV) na hora e você processa em tempo real.
- **D — Demonstração (6 itens):** exibir rotina já configurada, explicando o fluxo. Método passivo.
- **E — Evidência documental (1 item):** documentos técnicos / certificados.

### Condições operacionais da PoC
- Convocação com no mínimo **10 dias úteis** de antecedência (item 3.8).
- Prazo total de execução: **5 dias úteis** (prorrogável +5), das 08h às 17h (itens 3.9, 3.14).
- Cada requisito demonstrado em até **20 minutos**, com re-teste permitido (item 3.15).
- Ambiente instalado pela proponente; a SPPREV fornece apenas o link de internet (itens 3.2, 3.6).
- **Sem dados legados** — só dados fictícios descaracterizados fornecidos na hora (item 3.13).
  → **Consequência prática: residência de dados NÃO é problema para a PoC.** Supabase/Vercel são
  perfeitamente aceitáveis aqui. A residência só vira tema no contrato (horizonte 2).

---

## 2. Stack decidida

**Moderna, cloud-native** (ver DECISIONS.md, DECISION-005):

| Camada | Escolha | Cobre nativamente |
|--------|---------|-------------------|
| Banco + Auth | **Supabase** (Postgres, região São Paulo `sa-east-1`, RLS, Auth) | R31, R32, R33, R34, R35, R36 |
| Backend lógica pesada | **Node.js + TypeScript** (motor de folha, eSocial, OFX, integrações) | R01–R23, R27, R30 |
| Frontend | **React / Next.js** no **Vercel** (`gru1`) | R24, R25, R26, R37, R38, R39, R40 |
| Certificações | Herdadas do provedor de nuvem (ISO 27001 / SOC 2) | R42 |

**Por que não DataFlex:** os requisitos não-funcionais do edital (web 100%, TLS, SSO federado,
REST/SOAP, responsivo, ambientes isolados) vão contra a corrente do DataFlex; o pool de talento é mínimo;
e **o Claude Code é muito mais produtivo em TS/React/SQL do que em DataFlex** — sabotaria a própria
alavanca de velocidade de vocês. O ativo do sócio é o **conhecimento de domínio** (regras de folha,
financeiro, contábil), que vira especificação — não o toolchain.

---

## 3. Matriz dos 42 requisitos — triagem e donos

**Legenda dono:** `N` = Nilton (infra/web/integração/deploy) · `S` = Sócio (regras de domínio: folha, financeiro, contábil).
**Dificuldade:** 🔴 Crítico (go/no-go) · 🟠 Alta · 🟡 Média · 🟢 Baixa.

| ID | Área | Requisito (resumo) | Mét. | Dif. | Dono |
|----|------|--------------------|------|------|------|
| R01 | Folha | Parametrizar regra CCT/ACT com impacto no cálculo | T | 🔴 | S |
| R02 | Folha | Contagem de tempo de serviço x frequência | T | 🟠 | S |
| R03 | Folha | Gerar e **enviar evento ao eSocial** (exame ocupacional) | T | 🔴 | N+S |
| R04 | Folha | Cadastro de diversas jornadas de trabalho | T | 🟡 | S |
| R05 | Folha | **Importar ponto com erros (dados na hora) → gerar holerite** | T | 🔴 | S |
| R06 | Folha | Assinatura eletrônica do espelho de ponto | T | 🟡 | N |
| R07 | Folha | Férias + atualização de provisões financeiras | T | 🟠 | S |
| R08 | Folha | Alteração salarial retroativa + versionamento (trilha) | T | 🟠 | S |
| R09 | Capital Humano | Cadastro de curso de capacitação | T | 🟡 | S |
| R10 | Capital Humano | Processo de avaliação do empregado | T | 🟡 | S |
| R11 | Capital Humano | Ausências → impacto no cálculo de benefícios | T | 🟠 | S |
| R12 | Capital Humano | Cadastro de beneficiário + reembolso | T | 🟡 | S |
| R13 | Capital Humano | Cadastro de dependente | T | 🟢 | S |
| R14 | Capital Humano | Solicitação de benefício pelo empregado | T | 🟡 | S |
| R15 | Capital Humano | Cadastro estagiário + **evento ao eSocial** | T | 🔴 | N+S |
| R16 | Financeiro | Cenário orçamentário + rolling forecast | T | 🟠 | S |
| R17 | Financeiro | Bloqueio/reserva orçamentária + workflow de aprovação | T | 🟠 | S |
| R18 | Financeiro | **Importar OFX desconhecido (na hora) → conciliação automática** | T | 🔴 | N |
| R19 | Financeiro | Viabilidade econômica (VPL/TIR, Payback) | T | 🟠 | S |
| R20 | Compras | Triplo check (3-way matching) com bloqueio de divergência | T | 🟠 | S |
| R21 | Compras | Portal do fornecedor (upload NF, CND) | T | 🟡 | N |
| R22 | Compras | **Liquidar NF → baixa empenho + lançamento contábil + patrimônio** | T | 🔴 | S |
| R23 | Contratos | Contrato com reajuste IPC-FIPE + alerta de vencimento | T | 🟠 | S |
| R24 | Interop. | Chamada de API REST → dados para BI (Power BI) | D | 🟡 | N |
| R25 | Interop. | Drill-down em dashboard (macro → NF de origem) | D | 🟠 | N |
| R26 | Interface | Acesso responsivo em dispositivo móvel | T | 🟢 | N |
| R27 | Financeiro | **Sincronização com SIAFEM/SIGEFE (envio/retorno)** | T | 🔴 | N |
| R28 | Interface | Alerta automático de vencimento de contrato | T | 🟡 | N |
| R29 | Workflow | Publicar fluxo de aprovação visual com alçadas | T | 🟡 | N |
| R30 | LGPD | Anonimização / exclusão lógica de registro | T | 🟡 | N |
| R31 | Segurança | TLS 1.2+ / HTTPS ativo (inspeção do certificado) | T | 🟢 | N |
| R32 | Segurança | Controle de acesso por perfil restrito (acesso negado) | T | 🟢 | N |
| R33 | Segurança | Segregação de perfis (auditor não edita) | T | 🟢 | N |
| R34 | Segurança | Trilha de auditoria / timeline do documento | T | 🟡 | N |
| R35 | Segurança | SSO / federação SAML/OIDC (Azure AD/Google) | D | 🟠 | N |
| R36 | Performance | 5+ logins simultâneos + tempo de resposta | T | 🟢 | N |
| R37 | Interface | Acesso 100% via navegador (sem plugin/Java) | D | 🟢 | N |
| R38 | Interop. | Criar dashboard em tempo real com filtros pedidos | T | 🟠 | N |
| R39 | Workflow | Formulário eletrônico publicado para uso imediato | T | 🟡 | N |
| R40 | Ambientes | Segregação Produção x Homologação (bases isoladas) | D | 🟡 | N |
| R41 | Ambientes | Promoção segura de config Homolog → Produção | D | 🟡 | N |
| R42 | Segurança | Certificados ISO 27001 / SOC 2 Type II do data center | E | 🟢 | N |

**Resumo:** 🔴 7 críticos · 🟠 9 altos · 🟡 14 médios · 🟢 8 baixos + 1 documental.

---

## 4. Os 7 críticos (go/no-go da Semana 1)

Estes não dá para fingir ao vivo. **Se algum for inviável em 4 semanas, é melhor saber já na semana 1.**
São spikes de prova de viabilidade — não precisam estar bonitos, precisam **funcionar** com dados na hora.

1. **R01 + R05 — Motor de folha ao vivo.** Parametrizar regra (CCT/ACT), importar arquivo de ponto com
   erros propositais entregue pela Comissão, tratar e gerar holerite. É o item mais difícil. Dono: Sócio (regras) + Nilton (import/UI).
2. **R03 + R15 — eSocial.** Gerar o XML do evento e **enviar ao ambiente de homologação do eSocial**
   (público e disponível), com tela de confirmação de envio. Dono: Nilton (integração) + Sócio (dados do evento).
3. **R18 — Conciliação de OFX desconhecido.** Motor de categorização (regras + heurística/ML) que
   processa um OFX que vocês nunca viram, entregue na hora. Dono: Nilton.
4. **R22 — Integração nativa.** Liquidar NF disparando, na mesma transação, baixa de empenho +
   lançamento contábil + incorporação patrimonial. Dono: Sócio (modelo contábil).
5. **R27 — SIAFEM/SIGEFE.** O requisito diz "**simular** o fluxo de envio"; a evidência é uma **tela de
   monitoramento com status de envio/retorno**. Pode ser um adapter com endpoint simulado — não exige
   conexão real ao SIAFEM. Dono: Nilton.

**Decisão de go/no-go ao fim da Semana 1:** se algum crítico não tiver um caminho claro para "Aderente",
escalar imediatamente (reduzir escopo, buscar biblioteca/serviço pronto, ou reavaliar a participação).

---

## 5. Cronograma de 4 semanas

| Semana | Foco | Entregável |
|--------|------|-----------|
| **1 (08–14/07)** | Scaffold + os 7 críticos como spikes | Cada crítico com prova de viabilidade rodando com dado arbitrário. **Go/No-Go.** |
| **2 (15–21/07)** | 9 requisitos 🟠 altos + fundação de segurança (RLS, perfis, trilha) | R02, R07, R08, R11, R16, R17, R19, R20, R23, R25, R35 funcionando |
| **3 (22–28/07)** | 14 médios + 8 baixos + os 6 D + R42 | Todos os 42 "Aderente" em ambiente de homologação |
| **4 (29/07–05/08)** | Ensaio geral, roteiro de 20 min por requisito, ambiente de demo, plano B por item | **Dry-run completo dos 42.** Ambiente e roteiro prontos para 06/08 |

**Regra da Semana 4:** ensaiar cada um dos 42 cronometrado em ≤20 min, com dados que vocês NÃO
prepararam (peça a um terceiro para gerar), porque é assim que a Comissão vai testar.

---

## 6. Arquitetura "integration-ready" (para não retrabalhar no contrato)

Mesmo focando na PoC, construa isolando o que o contrato vai exigir:

- **Camada de integração desacoplada:** um diretório `integrations/` com adapters (eSocial, SIAFEM,
  Banco do Brasil, SEI, AUDESP…). Na PoC, só eSocial (real, homolog) e SIAFEM (simulado). No contrato,
  os outros ~13 entram sem reescrever o núcleo.
- **Multi-tenant desde o schema** (mesmo com 1 tenant na PoC) — o edital é SaaS.
- **Postgres em região São Paulo** — evita rediscussão de residência no contrato.
- **Trilha de auditoria transversal** (R34) implementada uma vez, usada por todos os módulos.

---

## 7. Coordenação entre você e o sócio

**Abandonar** o pipeline OPUS→SONNET→HAIKU sincronizado por markdown (SYNC/STATUS/PLANEJAMENTO/
DESENVOLVIMENTO/TAREFAS editados à mão). Foi isso que gerou merge conflict com o repo ainda vazio.

**Usar:**
- **GitHub Issues:** 1 requisito da Matriz = 1 issue (R01…R42), com o dono atribuído.
- **GitHub Projects:** board com colunas `Backlog → Em dev → Homologação → Aderente`.
- **Branches:** `feat/R05-folha-holerite`, `feat/R18-conciliacao-ofx` etc. Uma pessoa por branch/área.
- **Pull Requests:** nada entra em `main` sem PR. `main` protegida.
- **Divisão macro:** Sócio = domínio (folha, financeiro, contábil: R01–R23 exceto integrações web).
  Nilton = plataforma/integração/segurança/UI (R18, R24–R42, integrações). Os críticos R03/R15/R22 são em par.

---

## 8. Riscos honestos

- **Certificado digital ICP-Brasil (BLOQUEADOR da Semana 1):** o webservice do eSocial — inclusive
  o ambiente de **homologação/produção restrita** — exige autenticação com **certificado digital
  ICP-Brasil (e-CNPJ, tipo A1)**. Sem ele, R03/R15 não saem do papel. **Ação imediata:** verificar se a
  empresa já tem e-CNPJ A1 válido; se não, comprar JÁ (emissão por videoconferência, 1–2 dias). Enquanto
  isso, desenvolver geração+validação do XML contra o XSD oficial e o transporte atrás da interface
  `ESocialAdapter`, para plugar o certificado quando chegar.
- **Repositório PÚBLICO:** o repo expõe a estratégia da PoC, a matriz de requisitos e os riscos do time
  a qualquer um — inclusive ao 2º colocado do pregão. **Tornar privado imediatamente**
  (Settings → General → Danger Zone → Change visibility).
- **R42 não deixar para a Semana 3:** é só coletar os certificados ISO 27001/SOC 2 dos provedores
  (AWS/Supabase/Vercel) — 30 minutos de trabalho. Fazer na Semana 1 e tirar 1 dos 42 da mesa.
- **Escopo × prazo:** 42 requisitos all-or-nothing em 4 semanas do zero é altíssimo risco. A folha
  previdenciária ao vivo (R01/R05) e o eSocial (R03/R15) são os que podem inviabilizar. Por isso a
  Semana 1 é go/no-go — para decidir cedo, não tarde.
- **Cláusula 5.5:** não adianta "hardcodar" resultado; os testes T usam dados da Comissão na hora.
- **Reprovação:** desclassifica e chama o 2º colocado (item 8.2). Avaliar com apoio jurídico as
  obrigações de sustentar a proposta sob a Lei 14.133 antes de qualquer decisão de desistência.

*(Não sou advogado; as leituras jurídicas do edital devem ser confirmadas com assessoria.)*

---

**Fonte:** EDITAL DE PREGÃO ELETRÔNICO SPPREV Nº 90011/2026 — Anexo I (Termo de Referência),
Anexo I-D (Requisitos), Anexo I-E (Prova de Conceito e Matriz de Requisitos).
**Última atualização:** 2026-07-08
