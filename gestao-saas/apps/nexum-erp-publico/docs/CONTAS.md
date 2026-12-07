# 🔑 Inventário de contas do projeto (SEM senhas — leia a regra abaixo)

> **REGRA: senha, chave de API e certificado NUNCA entram neste repositório** (nem privado).
> O histórico do git guarda tudo para sempre, e vamos demonstrar requisitos de SEGURANÇA na PoC —
> não podemos falhar nisso internamente. As senhas ficam num cofre compartilhado
> (**Bitwarden** — plano gratuito atende 2 usuários: bitwarden.com → criar Organization).
> Este arquivo registra apenas O QUE existe, ONDE e QUEM é o dono.

| Serviço | Conta / e-mail | Para quê | Dono | Senha em |
|---------|---------------|----------|------|----------|
| GitHub (org do projeto) | `nexumengenharia` | Repo `gestao-saas`, issues, PRs | Nilton | Bitwarden |
| GitHub (pessoal) | `niltonferreiraribeiro` | Colaborador do repo | Nilton | Bitwarden |
| Supabase — projeto único `GestaoSaaS` | org `nexumengenharia`, ref `fpbnixbasqnvjxinntfj` | Banco+Auth compartilhado do **portfólio inteiro** (1 schema por sistema — ver DECISION-008 e DECISION-010, `docs/CHECKLIST-SCHEMA-NOVO.md`). Este sistema: schema `sistema_licitacao` | Nilton | Bitwarden |
| Vercel | _e-mail usado_ | Deploy `web` | Nilton | Bitwarden |
| e-CNPJ A1 (ICP-Brasil) | CNPJ da empresa | eSocial R03/R15 (webservice) | Nilton | Bitwarden (arquivo .pfx + senha) — **já existe, confirmado em 18/07** |
| eSocial (gov.br da empresa) | _preencher_ | Portal/procuração eletrônica | _definir_ | Bitwarden |

## Chaves de API e `.env`
- Chaves do Supabase (`SUPABASE_URL`, `ANON_KEY`, `SERVICE_ROLE_KEY`) vivem em `.env.local`
  de cada app (**gitignored**) e no Bitwarden. `SERVICE_ROLE_KEY` só no `api`, nunca no web.
- Se alguma chave vazar/for commitada por acidente: rotacionar imediatamente no dashboard
  (Supabase → Settings → API → Reset) e avisar o outro.
- **Só 1 projeto Supabase (não homolog+prod)** — decisão pós-pivô, ver DECISION-008 em
  `DECISIONS.md`. Confirmar se a região é `sa-east-1` (decidida em DECISION-005) ao criar/checar
  o projeto — não confirmado ainda nesta sessão.
- **Cuidado com tradução automática do navegador no SQL Editor do Supabase**: o Chrome pode
  traduzir o SQL colado (`create table` → `criar tabela`), o que quebra a migração. Sempre
  desativar tradução ("Mostrar original") antes de colar/rodar SQL lá.

**Última atualização:** 2026-07-14
