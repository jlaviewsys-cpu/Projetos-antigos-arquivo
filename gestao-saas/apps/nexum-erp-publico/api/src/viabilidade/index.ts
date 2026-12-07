// api/src/viabilidade — API pública da viabilidade econômica de investimento (R19).
export {
  calcularPaybackDescontado,
  calcularPaybackSimples,
  calcularTIR,
  calcularVPL,
  calcularViabilidadeInvestimento,
  type ResultadoViabilidade,
} from "./motor.js";
export { analisarViabilidade, listarAnalisesViabilidade, type ResultadoViabilidadePersistencia } from "./persistencia.js";
