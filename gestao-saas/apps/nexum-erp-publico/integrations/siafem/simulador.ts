// integrations/siafem/simulador.ts — R27: simulador do fluxo SIAFEM/SIGEFE.
// O edital pede "SIMULAR o fluxo de envio de uma liquidação" com monitor de
// envio/retorno. A simulação é DETERMINÍSTICA (valida o dado recebido), para
// funcionar com qualquer dado que a Comissão entregar (cláusula 5.5) e para o
// retorno de erro ser explicável — não é retorno aleatório nem hardcoded.
import type { LiquidacaoDespesa, StatusIntegracao, SiafemAdapter } from "./index.js";

// Formato usual de nota de empenho: AAAA + "NE" + 6 dígitos (ex.: 2026NE000123)
const EMPENHO_RE = /^\d{4}NE\d{6}$/i;
const COMPETENCIA_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Valida a liquidação como o SIAFEM validaria. Retorna lista de erros (vazia = ok). */
export function validarLiquidacao(l: LiquidacaoDespesa): string[] {
  const erros: string[] = [];
  if (!EMPENHO_RE.test(l.empenho ?? "")) erros.push(`empenho "${l.empenho}" fora do padrão AAAANE999999`);
  if (!(l.valor > 0)) erros.push(`valor deve ser positivo (recebido: ${l.valor})`);
  if (!l.favorecido?.trim()) erros.push("favorecido é obrigatório");
  if (!COMPETENCIA_RE.test(l.competencia ?? "")) erros.push(`competência "${l.competencia}" fora do padrão AAAA-MM`);
  return erros;
}

export class SiafemSimuladoAdapter implements SiafemAdapter {
  private fila = new Map<string, StatusIntegracao>();
  private seq = 0;

  /** atrasoMs: tempo até o "retorno" do SIAFEM chegar (visível no monitor). */
  constructor(private atrasoMs = 3000) {}

  async enviarLiquidacao(l: LiquidacaoDespesa): Promise<StatusIntegracao> {
    const id = `SIAFEM-${new Date().getFullYear()}-${String(++this.seq).padStart(5, "0")}`;
    const status: StatusIntegracao = {
      id,
      enviadoEm: new Date().toISOString(),
      status: "enviado",
      mensagem: `Liquidação do empenho ${l.empenho} (${l.favorecido}) transmitida. Aguardando retorno...`,
    };
    this.fila.set(id, status);

    const erros = validarLiquidacao(l);
    setTimeout(() => {
      const atual = this.fila.get(id);
      if (!atual) return;
      this.fila.set(id, {
        ...atual,
        retornoEm: new Date().toISOString(),
        status: erros.length ? "retorno_erro" : "retorno_ok",
        mensagem: erros.length
          ? `SIAFEM rejeitou: ${erros.join("; ")}`
          : `Liquidação registrada no SIAFEM sob protocolo ${id}. Empenho ${l.empenho} baixado.`,
      });
    }, this.atrasoMs);

    return status;
  }

  async monitorar(): Promise<StatusIntegracao[]> {
    return [...this.fila.values()].sort((a, b) => b.enviadoEm.localeCompare(a.enviadoEm));
  }
}
