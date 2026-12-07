# 📋 As 42 Issues da PoC — prontas para o GitHub

> Uma issue por requisito da Matriz (Anexo I-E). Crie no repositório `nexumengenharia/gestao-saas`.
> Duas formas: (1) copiar/colar cada bloco abaixo, ou (2) rodar `scripts/criar-issues.sh` (cria todas de uma vez).

**Legenda dono:** `nilton` = plataforma/integração/UI · `socio` = domínio (folha/financeiro/contábil) · `par` = em dupla.

---

## R01 — Parametrizar uma regra derivada de CCT/ACT com impacto em cá

**Título:** `R01 — Folha de Pagamento`

- **Área:** Folha de Pagamento
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🔴 critico

**Cenário (o que a Comissão testa):** Parametrizar uma regra derivada de CCT/ACT com impacto em cálculo.

**Evidência exigida:** Relatório ou evidência que demonstre a regra parametrizada e seus impactos no cálculo.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R02 — Gerar Certidão de Tempo de Serviço com integração ao módulo 

**Título:** `R02 — Folha de Pagamento`

- **Área:** Folha de Pagamento
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟠 alta

**Cenário (o que a Comissão testa):** Gerar Certidão de Tempo de Serviço com integração ao módulo de frequência.

**Evidência exigida:** Relatório (Certidão) comprovando a correta contagem de tempo para os fins especificados.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R03 — Lançar exame médico ocupacional (evento S-2220) e enviar ao 

**Título:** `R03 — Folha de Pagamento`

- **Área:** Folha de Pagamento
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** par (em dupla)
- **Dificuldade:** 🔴 critico

**Cenário (o que a Comissão testa):** Lançar exame médico ocupacional (evento S-2220) e enviar ao eSocial pela plataforma do sistema.

**Evidência exigida:** Comprovação de que o evento foi enviado corretamente ao eSocial, na tela de envios do sistema.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R04 — Cadastrar diversas jornadas de trabalho

**Título:** `R04 — Folha de Pagamento`

- **Área:** Folha de Pagamento
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Cadastrar diversas jornadas de trabalho.

**Evidência exigida:** Espelho de ponto do empregado contendo a jornada estabelecida a ele.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R05 — Importar arquivo de marcações (layout padrão) com erros prop

**Título:** `R05 — Folha de Pagamento`

- **Área:** Folha de Pagamento
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🔴 critico

**Cenário (o que a Comissão testa):** Importar arquivo de marcações (layout padrão) com erros propositais fornecido pela Comissão e validar o tratamento.

**Evidência exigida:** Espelho de ponto e respectivo holerite/demonstrativo de verbas gerado.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R06 — Usar assinatura eletrônica pessoal para assinar o espelho de

**Título:** `R06 — Folha de Pagamento`

- **Área:** Folha de Pagamento
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Usar assinatura eletrônica pessoal para assinar o espelho de ponto pelo sistema.

**Evidência exigida:** Espelho de ponto assinado pelo empregado e pela chefia imediata.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R07 — Simular a programação de férias de um colaborador e verifica

**Título:** `R07 — Folha de Pagamento`

- **Área:** Folha de Pagamento
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟠 alta

**Cenário (o que a Comissão testa):** Simular a programação de férias de um colaborador e verificar a atualização das provisões financeiras.

**Evidência exigida:** Dashboard de provisões atualizado + relatório de escala de férias + aviso de férias.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R08 — Realizar alteração salarial retroativa e verificar se o sist

**Título:** `R08 — Folha de Pagamento`

- **Área:** Folha de Pagamento
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟠 alta

**Cenário (o que a Comissão testa):** Realizar alteração salarial retroativa e verificar se o sistema mantém o versionamento correto.

**Evidência exigida:** Log de auditoria/trilha de histórico funcional do colaborador.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R09 — Criar um cenário de cadastro de curso de capacitação

**Título:** `R09 — Capital Humano`

- **Área:** Capital Humano
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Criar um cenário de cadastro de curso de capacitação.

**Evidência exigida:** Relatório ou evidência que demonstre os dados cadastrados.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R10 — Simular um processo de avaliação do empregado

**Título:** `R10 — Capital Humano`

- **Área:** Capital Humano
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Simular um processo de avaliação do empregado.

**Evidência exigida:** Relatório ou evidência que demonstre as notas da avaliação.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R11 — Simular planilha de ausências dos empregados e ver impacto n

**Título:** `R11 — Capital Humano`

- **Área:** Capital Humano
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟠 alta

**Cenário (o que a Comissão testa):** Simular planilha de ausências dos empregados e ver impacto no cálculo de benefícios.

**Evidência exigida:** Evidência da regra parametrizada e seus impactos no cálculo da gestão de benefícios.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R12 — Simular cadastro do beneficiário e enviar documento para ree

**Título:** `R12 — Capital Humano`

- **Área:** Capital Humano
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Simular cadastro do beneficiário e enviar documento para reembolso.

**Evidência exigida:** Relatório ou evidência que demonstre os dados cadastrados.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R13 — Simular cadastro do beneficiário e dependente

**Título:** `R13 — Capital Humano`

- **Área:** Capital Humano
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟢 baixa

**Cenário (o que a Comissão testa):** Simular cadastro do beneficiário e dependente.

**Evidência exigida:** Relatório ou evidência que demonstre os dados cadastrados.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R14 — Simular a solicitação do benefício pelo empregado

**Título:** `R14 — Capital Humano`

- **Área:** Capital Humano
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Simular a solicitação do benefício pelo empregado.

**Evidência exigida:** Relatório ou evidência que demonstre a solicitação requerida.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R15 — Simular cadastro de estagiário e geração do evento (S-2300) 

**Título:** `R15 — Capital Humano`

- **Área:** Capital Humano
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** par (em dupla)
- **Dificuldade:** 🔴 critico

**Cenário (o que a Comissão testa):** Simular cadastro de estagiário e geração do evento (S-2300) ao eSocial.

**Evidência exigida:** Relatório ou evidência que demonstre a efetividade do envio.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R16 — Criar cenário orçamentário (Budget) e realizar simulação de 

**Título:** `R16 — Gestão Financeira`

- **Área:** Gestão Financeira
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟠 alta

**Cenário (o que a Comissão testa):** Criar cenário orçamentário (Budget) e realizar simulação de rolling forecast com novos índices.

**Evidência exigida:** Relatório comparativo de cenários (Orçado vs. Realizado vs. Previsto).

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R17 — Tentar compra que exceda o saldo de um centro de custo e val

**Título:** `R17 — Gestão Financeira`

- **Área:** Gestão Financeira
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟠 alta

**Cenário (o que a Comissão testa):** Tentar compra que exceda o saldo de um centro de custo e validar o bloqueio/fluxo de aprovação.

**Evidência exigida:** Print da tela de alerta de bloqueio e log do workflow de solicitação de remanejamento.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R18 — Importar arquivo de extrato (OFX/TXT) desconhecido pelo Lici

**Título:** `R18 — Gestão Financeira`

- **Área:** Gestão Financeira
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🔴 critico

**Cenário (o que a Comissão testa):** Importar arquivo de extrato (OFX/TXT) desconhecido pelo Licitante e demonstrar a acurácia da categorização automática.

**Evidência exigida:** Tela de conciliação com as sugestões de-para realizadas pelo sistema.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R19 — Inserir premissas de um projeto de investimento e solicitar 

**Título:** `R19 — Gestão Financeira`

- **Área:** Gestão Financeira
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟠 alta

**Cenário (o que a Comissão testa):** Inserir premissas de um projeto de investimento e solicitar cálculo de indicadores de viabilidade.

**Evidência exigida:** Relatório de Estudo de Viabilidade com gráficos de Payback e cálculos de VPL/TIR.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R20 — Entrada de NF com divergência de valor/quantidade vs. pedido

**Título:** `R20 — Compras e Contratos`

- **Área:** Compras e Contratos
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟠 alta

**Cenário (o que a Comissão testa):** Entrada de NF com divergência de valor/quantidade vs. pedido e confirmar o bloqueio (3-way matching).

**Evidência exigida:** Relatório de conferência fiscal apontando a não conformidade e o bloqueio do fluxo.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R21 — Simular acesso de fornecedor para upload de NF e atualização

**Título:** `R21 — Compras e Contratos`

- **Área:** Compras e Contratos
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Simular acesso de fornecedor para upload de NF e atualização de CND vencida (Portal do Fornecedor).

**Evidência exigida:** Print do Portal do Fornecedor e log de atualização automática no cadastro do ERP.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R22 — Liquidar a nota de compra de um bem permanente e, simultanea

**Título:** `R22 — Compras e Contratos`

- **Área:** Compras e Contratos
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🔴 critico

**Cenário (o que a Comissão testa):** Liquidar a nota de compra de um bem permanente e, simultaneamente, baixar o empenho, lançar contábil e incorporar ao patrimônio.

**Evidência exigida:** Teste validado das três ações simultâneas (empenho + contábil + inventário patrimonial).

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R23 — Configurar contrato com reajuste anual por IPC-FIPE e verifi

**Título:** `R23 — Compras e Contratos`

- **Área:** Compras e Contratos
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** socio
- **Dificuldade:** 🟠 alta

**Cenário (o que a Comissão testa):** Configurar contrato com reajuste anual por IPC-FIPE e verificar o disparo de alerta de vencimento.

**Evidência exigida:** Notificação recebida (e-mail/sistema) e tela de controle de marcos contratuais.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R24 — Realizar chamada de API (REST/SOAP) para extração de dados b

**Título:** `R24 — Interoperabilidade`

- **Área:** Interoperabilidade
- **Método:** D (Demonstração — rotina já configurada)
- **Dono:** nilton
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Realizar chamada de API (REST/SOAP) para extração de dados brutos para ferramenta externa (ex: Power BI).

**Evidência exigida:** JSON de resposta da API ou visualização dos dados em ferramenta de BI de terceiros.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R25 — Em dashboard gerencial, navegar de indicador macro (ex: Cust

**Título:** `R25 — Interoperabilidade`

- **Área:** Interoperabilidade
- **Método:** D (Demonstração — rotina já configurada)
- **Dono:** nilton
- **Dificuldade:** 🟠 alta

**Cenário (o que a Comissão testa):** Em dashboard gerencial, navegar de indicador macro (ex: Custo Total) até o documento de origem (NF).

**Evidência exigida:** Gravação de tela (GIF/vídeo) demonstrando a navegação granular sem perda de performance.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R26 — Acessar o sistema por navegador em dispositivo móvel para ap

**Título:** `R26 — Interface`

- **Área:** Interface
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🟢 baixa

**Cenário (o que a Comissão testa):** Acessar o sistema por navegador em dispositivo móvel para aprovar um fluxo de workflow.

**Evidência exigida:** Botões e informações legíveis e operacionais em tela reduzida.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R27 — Simular o fluxo de envio de uma liquidação de despesa para o

**Título:** `R27 — Gestão Financeira`

- **Área:** Gestão Financeira
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🔴 critico

**Cenário (o que a Comissão testa):** Simular o fluxo de envio de uma liquidação de despesa para os sistemas do Estado (SIAFEM/SIGEFE).

**Evidência exigida:** Tela de monitoramento de integração com status de envio/retorno.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R28 — Criar alerta automático para vencimento de contrato

**Título:** `R28 — Interface`

- **Área:** Interface
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Criar alerta automático para vencimento de contrato.

**Evidência exigida:** Sistema dispara a notificação no dashboard do usuário.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R29 — Configurar e publicar em tempo real um fluxo de aprovação co

**Título:** `R29 — Workflow`

- **Área:** Workflow
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Configurar e publicar em tempo real um fluxo de aprovação com regras de alçada.

**Evidência exigida:** Demonstração do workflow ativo e teste de percurso de aprovação conforme o desenho.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R30 — Executar procedimento de anonimização ou exclusão lógica de 

**Título:** `R30 — LGPD`

- **Área:** LGPD
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Executar procedimento de anonimização ou exclusão lógica de um registro específico indicado pela Comissão.

**Evidência exigida:** Relatório de auditoria mostrando a execução do procedimento de proteção de dados.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R31 — Acessar a aplicação e inspecionar os detalhes do certificado

**Título:** `R31 — Segurança`

- **Área:** Segurança
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🟢 baixa

**Cenário (o que a Comissão testa):** Acessar a aplicação e inspecionar os detalhes do certificado de segurança no navegador.

**Evidência exigida:** Detalhamento do certificado SSL/TLS (versão 1.2 ou superior) e protocolo HTTPS ativo.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R32 — Criar usuário com perfil restrito (ex: apenas Compras) e ten

**Título:** `R32 — Segurança`

- **Área:** Segurança
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🟢 baixa

**Cenário (o que a Comissão testa):** Criar usuário com perfil restrito (ex: apenas Compras) e tentar acessar o módulo de Folha.

**Evidência exigida:** Captura de tela com 'Acesso Negado' ou ausência do menu restrito para o perfil.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R33 — Acessar com perfil de Auditor e tentar excluir/alterar regis

**Título:** `R33 — Segurança`

- **Área:** Segurança
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🟢 baixa

**Cenário (o que a Comissão testa):** Acessar com perfil de Auditor e tentar excluir/alterar registro de log ou transação financeira consolidada.

**Evidência exigida:** Bloqueio sistêmico da função de edição/exclusão, mantendo apenas a visualização.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R34 — Selecionar registro (ex: NF) e exibir o histórico de vida (q

**Título:** `R34 — Segurança`

- **Área:** Segurança
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Selecionar registro (ex: NF) e exibir o histórico de vida (quem criou, aprovou, pagou).

**Evidência exigida:** Tela de Trilha de Auditoria / Timeline do documento com o encadeamento de ações.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R35 — Demonstrar fluxo de autenticação integrado a provedor extern

**Título:** `R35 — Segurança`

- **Área:** Segurança
- **Método:** D (Demonstração — rotina já configurada)
- **Dono:** nilton
- **Dificuldade:** 🟠 alta

**Cenário (o que a Comissão testa):** Demonstrar fluxo de autenticação integrado a provedor externo (Azure AD/Google) sem nova senha.

**Evidência exigida:** Gravação/demonstração ao vivo do redirecionamento e login automático via SAML/OIDC.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R36 — Login simultâneo de pelo menos 5 membros da comissão executa

**Título:** `R36 — Performance`

- **Área:** Performance
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🟢 baixa

**Cenário (o que a Comissão testa):** Login simultâneo de pelo menos 5 membros da comissão executando consultas ao mesmo tempo.

**Evidência exigida:** Log de acessos com usuários ativos e relatório de tempo de resposta da aplicação.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R37 — Acessar o ERP em máquina sem softwares instalados, só com na

**Título:** `R37 — Interface`

- **Área:** Interface
- **Método:** D (Demonstração — rotina já configurada)
- **Dono:** nilton
- **Dificuldade:** 🟢 baixa

**Cenário (o que a Comissão testa):** Acessar o ERP em máquina sem softwares instalados, só com navegador padrão.

**Evidência exigida:** Print da tela inteira do navegador executando funções complexas sem plugins ou Java local.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R38 — Criar gráfico/painel utilizando filtros e dimensões solicita

**Título:** `R38 — Interoperabilidade`

- **Área:** Interoperabilidade
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🟠 alta

**Cenário (o que a Comissão testa):** Criar gráfico/painel utilizando filtros e dimensões solicitados pela Comissão no momento.

**Evidência exigida:** Dashboard funcional criado em tempo real com filtros aplicados e salvos.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R39 — Criar formulário de 'Solicitação Interna' com campos de text

**Título:** `R39 — Workflow`

- **Área:** Workflow
- **Método:** T (Teste prático — ao vivo, dado da Comissão na hora)
- **Dono:** nilton
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Criar formulário de 'Solicitação Interna' com campos de texto e data e publicá-lo para uso imediato.

**Evidência exigida:** Formulário disponível no portal do usuário e registro de uma resposta de teste.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R40 — Acessar URLs de Produção e Homologação, demonstrando que são

**Título:** `R40 — Ambientes`

- **Área:** Ambientes
- **Método:** D (Demonstração — rotina já configurada)
- **Dono:** nilton
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Acessar URLs de Produção e Homologação, demonstrando que são bases de dados isoladas.

**Evidência exigida:** Prints das URLs distintas + alteração em um ambiente não reflete no outro.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R41 — Demonstrar como uma regra criada em Homologação é promovida 

**Título:** `R41 — Ambientes`

- **Área:** Ambientes
- **Método:** D (Demonstração — rotina já configurada)
- **Dono:** nilton
- **Dificuldade:** 🟡 media

**Cenário (o que a Comissão testa):** Demonstrar como uma regra criada em Homologação é promovida para Produção com segurança.

**Evidência exigida:** Documentação do fluxo de deploy ou demonstração da ferramenta de transporte de config.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---

## R42 — Apresentar documentos de conformidade com padrões de seguran

**Título:** `R42 — Segurança`

- **Área:** Segurança
- **Método:** E (Evidência documental)
- **Dono:** nilton
- **Dificuldade:** 🟢 baixa

**Cenário (o que a Comissão testa):** Apresentar documentos de conformidade com padrões de segurança reconhecidos.

**Evidência exigida:** Cópia digitalizada de certificados ISO 27001, SOC 2 Type II ou declaração de conformidade do Data Center.

**Definition of Done:** funciona com dado arbitrário (não hardcoded) · demonstrável em ≤20 min · RLS+policy se toca dado · grava em audit_log se escreve · PR revisado e mergeado · ensaiado no dry-run.

---
