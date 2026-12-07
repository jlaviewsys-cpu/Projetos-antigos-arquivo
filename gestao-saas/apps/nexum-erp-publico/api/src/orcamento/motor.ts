// api/src/orcamento/motor.ts — R16: cenário orçamentário (budget) e rolling
// forecast com novos índices. Puro, sem I/O — testável isoladamente da
// busca de orçamento/lançamentos no banco.
const r2 = (n: number) => Math.round(n * 100) / 100;
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export interface LinhaOrcamentaria {
  competencia: string; // AAAA-MM
  orcado: number;
  realizado: number;
  previsto: number;
  regra: string;
}

export interface ResultadoRelatorioOrcamentario {
  linhas: LinhaOrcamentaria[];
  totalOrcado: number;
  totalRealizado: number;
  totalPrevisto: number;
}

/**
 * Calcula o relatório comparativo Orçado × Realizado × Previsto (evidência
 * exigida pelo R16). O exercício é distribuído em 12 meses iguais (base
 * uniforme — sazonalização fica para uma versão futura). Meses até a
 * competência de referência (inclusive) usam o Realizado como Previsto —
 * o que já aconteceu é o melhor forecast do passado; meses futuros
 * reprojetam o orçado mensal pelo índice informado (rolling forecast).
 */
export function calcularRelatorioOrcamentario(
  valorOrcadoAnual: number,
  exercicio: number,
  competenciaReferencia: string,
  indice: number,
  realizados: Array<{ competencia: string; valor: number }>
): ResultadoRelatorioOrcamentario {
  const valorMensalBase = r2(valorOrcadoAnual / 12);
  const linhas: LinhaOrcamentaria[] = [];

  for (let mes = 1; mes <= 12; mes++) {
    const competencia = `${exercicio}-${String(mes).padStart(2, "0")}`;
    const orcado = valorMensalBase;
    const realizado = r2(
      realizados.filter((r) => r.competencia === competencia).reduce((soma, r) => soma + r.valor, 0)
    );
    const ehPassadoOuAtual = competencia <= competenciaReferencia;

    let previsto: number;
    let regra: string;
    if (ehPassadoOuAtual) {
      previsto = realizado;
      regra =
        realizado > 0
          ? `Mês encerrado — previsto = realizado (${brl(realizado)}).`
          : `Mês encerrado sem lançamento — previsto = realizado (${brl(0)}).`;
    } else {
      previsto = r2(valorMensalBase * indice);
      regra = `Mês futuro (rolling forecast) — previsto = orçado mensal (${brl(valorMensalBase)}) × índice ${indice} = ${brl(previsto)}.`;
    }

    linhas.push({ competencia, orcado, realizado, previsto, regra });
  }

  const totalOrcado = r2(linhas.reduce((s, l) => s + l.orcado, 0));
  const totalRealizado = r2(linhas.reduce((s, l) => s + l.realizado, 0));
  const totalPrevisto = r2(linhas.reduce((s, l) => s + l.previsto, 0));

  return { linhas, totalOrcado, totalRealizado, totalPrevisto };
}

export interface ResultadoVerificacaoSaldo {
  bloqueada: boolean;
  saldoDisponivelAntes: number;
  saldoDisponivelDepois: number; // só cai se não bloqueada — a reserva
  motivo: string;
}

/**
 * R17 — Bloqueio/reserva orçamentária: o saldo disponível de um centro de
 * custo é orçado − realizado − reservado (solicitações PENDENTE/APROVADA
 * já contam contra o saldo, mesmo antes de virarem gasto real). Se o valor
 * pedido exceder o saldo, a compra é bloqueada — nada é reservado. Puro,
 * sem I/O — testável isoladamente da busca de orçamento/realizado/reservas
 * no banco.
 */
export function verificarSaldoOrcamentario(
  valorOrcadoAnual: number,
  totalRealizado: number,
  totalReservado: number,
  valorSolicitado: number
): ResultadoVerificacaoSaldo {
  const saldoDisponivel = r2(valorOrcadoAnual - totalRealizado - totalReservado);

  if (valorSolicitado > saldoDisponivel) {
    return {
      bloqueada: true,
      saldoDisponivelAntes: saldoDisponivel,
      saldoDisponivelDepois: saldoDisponivel,
      motivo: `Compra de ${brl(valorSolicitado)} BLOQUEADA — saldo disponível é ${brl(saldoDisponivel)} (orçado ${brl(valorOrcadoAnual)} − realizado ${brl(totalRealizado)} − reservado ${brl(totalReservado)}).`,
    };
  }

  const saldoDisponivelDepois = r2(saldoDisponivel - valorSolicitado);
  return {
    bloqueada: false,
    saldoDisponivelAntes: saldoDisponivel,
    saldoDisponivelDepois,
    motivo: `Compra de ${brl(valorSolicitado)} RESERVADA (aguardando aprovação) — saldo disponível cai de ${brl(saldoDisponivel)} para ${brl(saldoDisponivelDepois)}.`,
  };
}
