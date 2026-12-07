// apps/api/src/folha/tipos.ts — Domínio da Folha (R01/R05).
// Os tipos de CONTRATO (Empregado/Holerite/Verba) vivem em packages/types — a tela
// /folha (apps/web) importa de lá, ninguém redefine (CONVENTIONS.md). Aqui ficam só
// os tipos LOCAIS ao motor de cálculo, que não interessam ao contrato com o front.

export type {
  Regime,
  Empregado,
  TipoVerba,
  Verba,
  Holerite,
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
} from "@gestao/types";

/** Resultado da apuração do ponto (R05) a partir das marcações importadas. */
export interface ApuracaoPonto {
  diasComRegistro: number;
  horasTrabalhadas: number; // total no mês
  horasExtras50: number; // extras dentro do limite normal
  horasExtras100: number; // extras excedentes
  horasNoturnas: number; // horas em período noturno (adicional)
  horasFaltantes: number; // déficit vs. jornada esperada (gera desconto)
  inconsistencias: string[]; // erros do arquivo TRATADOS e explicados (R05)
}

export class ErroFolha extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "ErroFolha";
  }
}
