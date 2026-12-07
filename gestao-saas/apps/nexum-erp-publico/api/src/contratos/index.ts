// api/src/contratos — API pública de contratos com reajuste e alerta de vencimento (R23).
export { aplicarReajuste, avaliarAlertaVencimento, calcularDiasParaVencer, montarMarcosContratuais, type ResultadoAlerta } from "./motor.js";
export {
  aplicarReajusteContrato,
  cadastrarContrato,
  listarAlertasVencimento,
  listarContratos,
  obterContratoDetalhado,
  type ResultadoContrato,
} from "./persistencia.js";
