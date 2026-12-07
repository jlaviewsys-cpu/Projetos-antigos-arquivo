// apps/api/src/folha/regras.ts — Parametrização de CCT/ACT e tabelas legais (R01).
// TUDO aqui é DADO configurável — nada de valor "chumbado" no motor. Mudar uma regra
// aqui (ou recebê-la na requisição) muda o cálculo, e o motor explica a origem na tela.
// ⚠️ As tabelas abaixo são EXEMPLOS realistas — CONFERIR/ATUALIZAR antes de uso oficial.

export interface FaixaINSS {
  ate: number; // teto da faixa (R$)
  aliquota: number; // ex.: 0.075
}

export interface FaixaIRRF {
  ate: number; // teto da faixa de base (R$); use Infinity na última
  aliquota: number; // ex.: 0.15
  deduzir: number; // parcela a deduzir (R$)
}

/** Adicional derivado de CCT/ACT — o coração do R01 (regra parametrizada com impacto). */
export interface AdicionalCCT {
  codigo: string;
  descricao: string;
  base: "SALARIO_BASE" | "FIXO";
  percentual?: number; // se base = SALARIO_BASE
  valorFixo?: number; // se base = FIXO
  incideINSS: boolean;
  incideIRRF: boolean;
  origem: string; // ex.: "CCT 2025 cláusula 12" — aparece na explicação da verba
}

export interface RegrasFolha {
  jornadaMensalHoras: number; // divisor do valor-hora (ex.: 220)
  jornadaDiariaHoras: number; // base para extras/faltas (ex.: 8)
  diasUteisCompetencia: number; // esperado no mês (para apurar faltas)
  percHoraExtra: number; // R01: 0.5 = 50%
  limiteHoraExtraNormalDia: number; // horas/dia a 50% antes de virar 100%
  percHoraExtraExcedente: number; // ex.: 1.0 = 100%
  percAdicionalNoturno: number; // ex.: 0.2 = 20%
  adicionais: AdicionalCCT[]; // adicionais de CCT/ACT
  inss: FaixaINSS[]; // progressiva por faixas
  irrf: FaixaIRRF[];
  deducaoPorDependente: number;
  percFGTS: number; // 0.08 (CLT); estatutário não recolhe FGTS
}

/** Conjunto de regras padrão (exemplos). Sobrescreva por competência/CCT via requisição. */
export function regrasPadrao(): RegrasFolha {
  return {
    jornadaMensalHoras: 220,
    jornadaDiariaHoras: 8,
    diasUteisCompetencia: 22,
    percHoraExtra: 0.5,
    limiteHoraExtraNormalDia: 2,
    percHoraExtraExcedente: 1.0,
    percAdicionalNoturno: 0.2,
    adicionais: [],
    // INSS — faixas progressivas (exemplo). Teto = último "ate".
    inss: [
      { ate: 1518.0, aliquota: 0.075 },
      { ate: 2793.88, aliquota: 0.09 },
      { ate: 4190.83, aliquota: 0.12 },
      { ate: 8157.41, aliquota: 0.14 },
    ],
    // IRRF mensal (exemplo).
    irrf: [
      { ate: 2259.2, aliquota: 0, deduzir: 0 },
      { ate: 2826.65, aliquota: 0.075, deduzir: 169.44 },
      { ate: 3751.05, aliquota: 0.15, deduzir: 381.44 },
      { ate: 4664.68, aliquota: 0.225, deduzir: 662.77 },
      { ate: Infinity, aliquota: 0.275, deduzir: 896.0 },
    ],
    deducaoPorDependente: 189.59,
    percFGTS: 0.08,
  };
}

/** Mescla regras recebidas sobre as padrão (deep-ish o suficiente para o caso de uso). */
export function comRegras(parcial?: Partial<RegrasFolha>): RegrasFolha {
  const base = regrasPadrao();
  if (!parcial) return base;
  return {
    ...base,
    ...parcial,
    adicionais: parcial.adicionais ?? base.adicionais,
    inss: parcial.inss ?? base.inss,
    irrf: parcial.irrf ?? base.irrf,
  };
}
