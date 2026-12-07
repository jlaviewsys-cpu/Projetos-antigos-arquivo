// apps/api/src/folha — API pública do motor de folha (R01/R05), da
// alteração salarial retroativa com versionamento (R08), de férias +
// provisões financeiras (R07) e de ausências + impacto em benefícios (R11).
export type {
  Empregado,
  Holerite,
  Verba,
  Regime,
  ApuracaoPonto,
  AlteracaoSalarial,
  HistoricoSalarial,
  ProgramacaoFerias,
  AvisoFerias,
  EventoAcumuloProvisao,
  SaldoProvisaoEmpregado,
  IndicadoresProvisao,
  TipoAusencia,
  Ausencia,
  RegraBeneficio,
  ImpactoBeneficio,
  CertidaoTempoServico,
} from "./tipos.js";
export { ErroFolha } from "./tipos.js";
export type { RegrasFolha, AdicionalCCT, FaixaINSS, FaixaIRRF } from "./regras.js";
export { regrasPadrao, comRegras } from "./regras.js";
export { apurarPonto } from "./parserPonto.js";
export {
  calcularHolerite,
  calcularINSS,
  calcularIRRF,
  salarioVigenteEm,
  traduzirErroFolha,
  calcularProvisaoMensal,
  calcularValorFerias,
  validarSaldoProvisao,
  calcularIndicadoresProvisao,
  regraBeneficioPadrao,
  calcularImpactoBeneficio,
  calcularCertidaoTempoServico,
} from "./motor.js";
export {
  persistirHolerite,
  alterarSalario,
  listarHistoricoSalarial,
  consultarSalarioVigente,
  acumularProvisao,
  programarFerias,
  listarProgramacoesFerias,
  listarSaldosProvisao,
  criarAusencia,
  calcularImpactoBeneficioDoMes,
  emitirCertidaoTempoServico,
  listarCertidoesTempoServico,
  type ResultadoPersistencia,
  type ResultadoPersistenciaFolha,
} from "./persistencia.js";
