# 🔌 Camada de Integração (`integrations/`)

Toda conversa com sistema externo passa por um **adapter** aqui — nunca direto de dentro de um módulo.
Isso mantém o núcleo limpo e deixa o Horizonte 2 (contrato, ~15 sistemas do Estado) entrar sem reescrever nada.

## Regra de ouro
Cada adapter expõe uma **interface** (contrato). O módulo de negócio depende da interface, não da
implementação. Assim dá para ter uma versão `real`, uma `homolog` e uma `simulada` (fake) do mesmo adapter.

## O que existe na PoC

| Pasta | Requisito | Modo na PoC |
|-------|-----------|-------------|
| `esocial/` | R03, R15 | **Real (homologação)** — enviar evento ao ambiente de homologação do eSocial |
| `siafem/`  | R27 | **Simulado** — o edital pede "simular o fluxo"; basta o monitor de envio/retorno |
| `banco/`   | R18 | Parser de **OFX** + motor de categorização (arquivo desconhecido na hora) |

## No contrato (depois da PoC)
Entram como novos adapters, sem tocar no núcleo: CONTABILIZA-SP, SIGEFE, SIGEPREV, SEI, AUDESP,
Banco do Brasil, NFS-e, Compras.gov, EFD-REINF, FGTS Digital, etc.
