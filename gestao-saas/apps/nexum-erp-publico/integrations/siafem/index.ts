// integrations/siafem — Adapter SIAFEM/SIGEFE (R27).
// A PoC pede "SIMULAR o fluxo de envio de uma liquidação" com tela de monitoramento
// de status envio/retorno. NÃO precisa conexão real ao SIAFEM na PoC. Dono: Nilton.

export interface LiquidacaoDespesa {
  empenho: string;
  valor: number;
  favorecido: string;
  competencia: string; // AAAA-MM
}

export interface StatusIntegracao {
  id: string;
  enviadoEm: string; // ISO
  status: "enviado" | "retorno_ok" | "retorno_erro";
  retornoEm?: string;
  mensagem?: string;
}

export interface SiafemAdapter {
  enviarLiquidacao(l: LiquidacaoDespesa): Promise<StatusIntegracao>;
  monitorar(): Promise<StatusIntegracao[]>;
}

// SiafemSimuladoAdapter: grava a liquidação e devolve um retorno fake após um
// atraso curto, alimentando a tela de monitoramento. Suficiente para R27.

export { SiafemSimuladoAdapter, validarLiquidacao } from "./simulador.js";
