// api/src/orcamento — API pública do cenário orçamentário e rolling forecast
// (R16) e do bloqueio/reserva orçamentária + workflow de aprovação (R17).
export {
  calcularRelatorioOrcamentario,
  verificarSaldoOrcamentario,
  type LinhaOrcamentaria,
  type ResultadoRelatorioOrcamentario,
  type ResultadoVerificacaoSaldo,
} from "./motor.js";
export {
  criarCentroCusto,
  decidirSolicitacao,
  definirOrcamentoAnual,
  gerarRelatorioOrcamentario,
  listarCentrosCusto,
  listarSolicitacoesCompra,
  registrarLancamentoRealizado,
  solicitarCompra,
  type ResultadoOrcamento,
} from "./persistencia.js";
