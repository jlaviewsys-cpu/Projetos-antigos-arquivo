// api/src/integracoes/motor.ts — R51: motor de integrações plugável.
// Lógica pura, testável, independente de I/O: validar a configuração de um conector
// conforme o tipo, e decidir o resultado do driver SIMULADO. O driver HTTP_WEBHOOK faz
// I/O de verdade (fetch) e por isso mora em persistencia.ts, não aqui.
import type { ResultadoValidacaoConector, TipoConector } from "@gestao/types";

export function validarConfiguracao(tipo: TipoConector, configuracao: Record<string, unknown>): ResultadoValidacaoConector {
  if (tipo === "HTTP_WEBHOOK") {
    const url = configuracao.url;
    if (typeof url !== "string" || !url.trim()) {
      return { valido: false, motivo: "Conector HTTP_WEBHOOK exige o campo 'url' na configuração." };
    }
    try {
      new URL(url);
    } catch {
      return { valido: false, motivo: `URL inválida na configuração: ${url}` };
    }
    return { valido: true, motivo: "Configuração válida." };
  }
  if (tipo === "SIMULADO") {
    const taxaSucesso = configuracao.taxaSucesso;
    if (typeof taxaSucesso !== "number" || taxaSucesso < 0 || taxaSucesso > 1) {
      return { valido: false, motivo: "Conector SIMULADO exige o campo 'taxaSucesso' (número entre 0 e 1) na configuração." };
    }
    return { valido: true, motivo: "Configuração válida." };
  }
  return { valido: false, motivo: `Tipo de conector desconhecido: ${tipo}` };
}

/** Hash simples e determinístico (não é criptográfico) — só para dar variação repetível ao driver simulado. */
function hashSimples(texto: string): number {
  let h = 0;
  for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Decide o resultado do driver SIMULADO a partir do payload recebido (arbitrário, cláusula
 * 5.5) e da taxaSucesso configurada — determinístico (mesmo payload + mesma taxa sempre dão
 * o mesmo resultado), sem Math.random, para ser testável.
 */
export function decidirExecucaoSimulada(payload: Record<string, unknown>, taxaSucesso: number): boolean {
  const h = hashSimples(JSON.stringify(payload));
  return h % 100 < Math.round(taxaSucesso * 100);
}
