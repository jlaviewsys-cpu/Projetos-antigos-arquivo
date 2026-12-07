// api/src/assinatura/motor.ts — R06: assinatura eletrônica do espelho de ponto.
// Cada papel (EMPREGADO, CHEFIA) só pode assinar uma vez por competência — segunda tentativa
// é bloqueada com mensagem específica, mesmo padrão de bloqueio das demais verticais.
import type { PapelAssinatura, ResultadoAssinatura } from "@gestao/types";

export function avaliarAssinatura(papel: PapelAssinatura, jaAssinadoPeloPapel: boolean): ResultadoAssinatura {
  if (jaAssinadoPeloPapel) {
    return { permitido: false, motivo: `Já existe assinatura de ${papel === "EMPREGADO" ? "empregado" : "chefia"} para esta competência.` };
  }
  return { permitido: true, motivo: "Assinatura permitida." };
}
