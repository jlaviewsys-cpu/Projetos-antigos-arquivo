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
| GitHub (sócio) | _preencher_ | Colaborador do repo | Sócio | Bitwarden |
| Supabase — projeto HOMOLOG | _e-mail usado_ | Banco+Auth homologação (R40) | Nilton | Bitwarden |
| Supabase — projeto PROD | _e-mail usado_ | Banco+Auth produção/demo (R40) | Nilton | Bitwarden |
| Vercel | _e-mail usado_ | Deploy `apps/web` | Nilton | Bitwarden |
| e-CNPJ A1 (ICP-Brasil) | CNPJ da empresa | eSocial R03/R15 (webservice) | _definir_ | Bitwarden (arquivo .pfx + senha) |
| eSocial (gov.br da empresa) | _preencher_ | Portal/procuração eletrônica | _definir_ | Bitwarden |

## Chaves de API e `.env`
- Chaves do Supabase (`SUPABASE_URL`, `ANON_KEY`, `SERVICE_ROLE_KEY`) vivem em `.env.local`
  de cada app (**gitignored**) e no Bitwarden. `SERVICE_ROLE_KEY` só no `apps/api`, nunca no web.
- Se alguma chave vazar/for commitada por acidente: rotacionar imediatamente no dashboard
  (Supabase → Settings → API → Reset) e avisar o outro.

**Última atualização:** 2026-07-09
