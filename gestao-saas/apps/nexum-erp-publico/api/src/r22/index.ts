// apps/api/src/r22 — API pública da liquidação integrada (R22) e do
// triplo check / conferência fiscal (R20, mesmas tabelas).
export { ErroR22, validarSaldo, montarPartidas, gerarTombamento, traduzirErroRpc, calcularIndicadores, conferirTripleMatch } from "./motor.js";
export {
  criarEmpenho,
  listarEmpenhos,
  criarNotaFiscal,
  listarNotasFiscais,
  listarPatrimonio,
  listarLiquidacoes,
  liquidar,
  registrarRecebimento,
  listarRecebimentos,
  recebimentoBloqueiaLiquidacao,
  type ResultadoPersistenciaR22,
} from "./persistencia.js";
