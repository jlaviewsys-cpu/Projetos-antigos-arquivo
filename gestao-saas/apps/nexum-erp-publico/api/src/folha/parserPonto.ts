// apps/api/src/folha/parserPonto.ts — Apuração do ponto (R05).
// A Comissão entrega um arquivo de marcações COM ERROS PROPOSITAIS na hora. O parser
// precisa TRATAR os erros (não quebrar) e explicar cada um — o tratamento é a evidência.
//
// Formato aceito (1 dia por linha), tolerante a separadores (espaço, ; , tab):
//   2026-07-01 08:00 12:00 13:00 17:00      (pares entrada/saída)
//   01/07/2026 08:00 12:00 13:00 18:30
// Erros tratados: marcação ímpar, saída <= entrada, horário inválido, data inválida,
// dia sem marcação. Nada de exceção não tratada — cada problema vira uma inconsistência.

import type { ApuracaoPonto } from "./tipos.js";
import type { RegrasFolha } from "./regras.js";

const NOITE_INICIO = 22 * 60; // 22:00
const NOITE_FIM = 5 * 60; // 05:00

function normalizarData(tok: string): string | undefined {
  let m = tok.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    const [, a, me, d] = m;
    if (+me >= 1 && +me <= 12 && +d >= 1 && +d <= 31) return `${a}-${me}-${d}`;
    return undefined;
  }
  m = tok.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) {
    const [, d, me, a] = m;
    if (+me >= 1 && +me <= 12 && +d >= 1 && +d <= 31) return `${a}-${me}-${d}`;
  }
  return undefined;
}

/** "HH:MM" -> minutos do dia, ou undefined se inválido. */
function minutos(tok: string): number | undefined {
  const m = tok.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return undefined;
  const h = +m[1],
    mi = +m[2];
  if (h === 24 && mi === 0) return 24 * 60; // "24:00" = fim do dia (notação comum de ponto)
  if (h > 23 || mi > 59) return undefined;
  return h * 60 + mi;
}

/** Minutos noturnos dentro do intervalo [ini, fim) (sem cruzar meia-noite). */
function minutosNoturnos(ini: number, fim: number): number {
  let total = 0;
  for (let t = ini; t < fim; t++) {
    const md = t % (24 * 60);
    if (md >= NOITE_INICIO || md < NOITE_FIM) total++;
  }
  return total;
}

function fmt(min: number): string {
  const h = Math.floor(min / 60),
    m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function apurarPonto(conteudo: string, regras: RegrasFolha): ApuracaoPonto {
  const inconsistencias: string[] = [];
  let diasComRegistro = 0;
  let minTrab = 0,
    minNoturno = 0,
    minExtra50 = 0,
    minExtra100 = 0,
    minFalta = 0;

  const linhas = (conteudo ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"));

  if (linhas.length === 0) {
    inconsistencias.push("Arquivo de ponto vazio ou sem linhas válidas.");
    return {
      diasComRegistro: 0,
      horasTrabalhadas: 0,
      horasExtras50: 0,
      horasExtras100: 0,
      horasNoturnas: 0,
      horasFaltantes: 0,
      inconsistencias,
    };
  }

  const limiteDia = regras.jornadaDiariaHoras * 60;
  const limiteExtra50 = regras.limiteHoraExtraNormalDia * 60;

  for (const linha of linhas) {
    const tokens = linha.split(/[\s;,\t]+/).filter(Boolean);
    const data = normalizarData(tokens[0]);
    if (!data) {
      inconsistencias.push(`Linha ignorada — data inválida: "${linha}"`);
      continue;
    }
    const marcas = tokens.slice(1);
    if (marcas.length === 0) {
      inconsistencias.push(`${data}: dia sem marcações.`);
      continue;
    }

    // valida horários; separa inválidos
    const mins: number[] = [];
    for (const tk of marcas) {
      const v = minutos(tk);
      if (v === undefined) inconsistencias.push(`${data}: horário inválido "${tk}" ignorado.`);
      else mins.push(v);
    }
    if (mins.length % 2 !== 0) {
      inconsistencias.push(`${data}: número ímpar de marcações — última batida sem par foi descartada.`);
      mins.pop();
    }
    if (mins.length === 0) {
      inconsistencias.push(`${data}: nenhuma marcação válida.`);
      continue;
    }

    let minDia = 0,
      noturnoDia = 0;
    for (let i = 0; i < mins.length; i += 2) {
      const ent = mins[i],
        sai = mins[i + 1];
      if (sai <= ent) {
        inconsistencias.push(`${data}: saída (${fmt(sai)}) <= entrada (${fmt(ent)}) — par descartado.`);
        continue;
      }
      minDia += sai - ent;
      noturnoDia += minutosNoturnos(ent, sai);
    }
    if (minDia === 0) continue;

    diasComRegistro++;
    minTrab += minDia;
    minNoturno += noturnoDia;

    // extras e faltas do dia (dirigidos pelo ponto)
    if (minDia > limiteDia) {
      const excedente = minDia - limiteDia;
      const em50 = Math.min(excedente, limiteExtra50);
      minExtra50 += em50;
      minExtra100 += excedente - em50;
    } else if (minDia < limiteDia) {
      minFalta += limiteDia - minDia;
    }
  }

  const h = (m: number) => Math.round((m / 60) * 100) / 100;
  return {
    diasComRegistro,
    horasTrabalhadas: h(minTrab),
    horasExtras50: h(minExtra50),
    horasExtras100: h(minExtra100),
    horasNoturnas: h(minNoturno),
    horasFaltantes: h(minFalta),
    inconsistencias,
  };
}
