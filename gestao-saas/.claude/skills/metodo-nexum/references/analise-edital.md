# Roteiro de análise de edital — caça às cláusulas que decidem o projeto

Editais de pregão eletrônico de software seguem uma anatomia previsível: Edital (regras da
disputa) + Termo de Referência/Anexo I (o serviço) + anexos (SLA, proposta, requisitos, prova
de conceito, minuta de contrato). O que decide o projeto está quase sempre nos ANEXOS, não no
corpo do edital. Leia o documento inteiro, mas extraia nesta ordem:

## 1. O instrumento de avaliação (o mais importante)

Procure por: "prova de conceito", "PoC", "demonstração", "amostra", "teste de conformidade",
"matriz de requisitos", "aderência".

- **Existe demonstração ao vivo?** Se sim, ela é o único alvo até acontecer — o contrato inteiro
  é irrelevante se a demo reprovar.
- **Qual a régua?** Tudo-ou-nada (um "não aderente" reprova) ou pontuação/percentual mínimo?
  Isso muda a estratégia: tudo-ou-nada exige atacar críticos primeiro; pontuação permite
  sacrificar requisitos caros.
- **Regras da demo**: prazo de convocação, duração total, tempo por requisito, quem fornece os
  dados (se o avaliador entrega dados na hora → proibido hardcode, motores precisam ser reais),
  re-teste permitido? ambiente de quem?
- **Métodos de comprovação por requisito**: Teste prático (T), Demonstração (D), Evidência
  documental (E). Os E são ganhos rápidos; os T com dado externo são os críticos.

## 2. A matriz de requisitos

Extraia TODOS os requisitos avaliados numa tabela: ID, área, resumo do cenário, evidência
exigida, método, dificuldade estimada, dono provável. Esta tabela vira o PLANO.md e as issues.
Classifique dificuldade pela pergunta: *"dá para fingir isso numa demo ao vivo?"* — o que não
dá para fingir (motor de cálculo, integração real, importação de arquivo desconhecido) é 🔴.

## 3. Obrigações do contrato que moldam a arquitetura

Procure por: "ANMS", "acordo de níveis", "SLA", "disponibilidade", "24x7", "glosa" →
disponibilidade mínima e penalidades. Procure "LGPD", "proteção de dados" → cláusula de dados
pessoais (auditoria, anonimização — implemente trilha e exclusão lógica desde o schema).
Procure "ISO 27001", "SOC 2", "Tier", "data center", "certifica" → evidências documentais de
infraestrutura (geralmente herdáveis do provedor de nuvem — colete cedo).
Procure "migração", "implantação", "cronograma", "semanas" → prazos do pós-assinatura.
Procure "residência", "território nacional", "hospedagem" → restrições de onde hospedar.
**Se hospedagem em nuvem comercial não for vedada, registre isso numa DECISION — evita
rediscussão de stack depois.**

## 4. Bloqueadores externos (prazo de terceiros — dispare no dia 1)

Cada integração citada no edital tem um pré-requisito não-código. Os recorrentes no setor
público brasileiro:

| Integração citada | Bloqueador a providenciar JÁ |
|---|---|
| eSocial / EFD-REINF / FGTS Digital | **Certificado digital ICP-Brasil e-CNPJ modelo A1** (arquivo .pfx — A3/token NÃO serve para webservice automatizado). Emissão 1–2 dias, mas só se disparada cedo |
| SIAFEM / SIGEFE / SIAFI | Verificar se o edital pede conexão real ou **simulação do fluxo** (comum!) — simulação = adapter fake com monitor de envio/retorno, muito mais barato |
| Gov.br / SSO federado | Conta gov.br da empresa, credenciamento OIDC/SAML no IdP do órgão |
| NFS-e / SEI / AUDESP / Compras.gov | Credenciamento e ambiente de homologação de cada um — prazos próprios |
| Open Finance / OFX bancário | Nenhum credenciamento para parsear OFX — mas teste com arquivos gerados por terceiros |

Além de integrações: repo GitHub **privado** desde o início, plano pago do banco/hosting antes
da demo (planos gratuitos pausam projetos por inatividade — fatal no dia da apresentação),
e cofre de senhas da dupla (Bitwarden) no primeiro dia.

## 5. O que registrar como DECISION desde o início

- Stack escolhida e por quê ela cobre os requisitos não-funcionais do edital (web, TLS, SSO,
  responsivo, ambientes isolados) — cite os itens do edital.
- Infra na demo × infra no contrato, com rotas de saída documentadas (o sistema deve ser
  portável: Postgres puro, auth em protocolo padrão).
- Coordenação por GitHub Issues/PRs (nunca status em markdown editado à mão por duas pessoas).

## Formato da Ficha do Edital (entregar ao usuário na Fase 0)

```
FICHA DO EDITAL — [órgão, nº do pregão]
Objeto: ...
Datas: [sessão pública / convocação / demonstração / assinatura]
Avaliação: [método, régua (tudo-ou-nada?), nº de requisitos, tempo por requisito, quem fornece os dados]
Requisitos: [total, quantos T/D/E, os 5–8 críticos nomeados]
Contrato: [SLA %, vigência, prazos de implantação, migração de dados?]
LGPD/Segurança: [cláusulas, certificações exigidas]
Integrações e bloqueadores externos: [lista com providência e prazo de cada]
Riscos honestos: [escopo×prazo, o que pode inviabilizar, dependências de terceiros]
```
