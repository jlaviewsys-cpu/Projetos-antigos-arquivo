// api/src/grc/motor.ts — R52: GRC — habilitação do fornecedor (R21) calculada no código,
// não em CHECK, para permitir mensagens específicas. Regra: fornecedor precisa de pelo menos
// uma CND (Certidão Negativa de Débitos) com validade em dia; NF não expira, então uma NF
// enviada não substitui a exigência de CND válida.
import type { ResultadoHabilitacaoFornecedor, TipoDocumentoFornecedor } from "@gestao/types";

export function avaliarHabilitacaoFornecedor(
  documentos: Array<{ tipo: TipoDocumentoFornecedor; dataValidade: string | null }>,
  hojeISO: string
): ResultadoHabilitacaoFornecedor {
  const cnds = documentos.filter((d) => d.tipo === "CND");
  if (cnds.length === 0) {
    return { status: "PENDENTE", motivo: "Nenhuma CND enviada ainda — fornecedor aguardando envio da certidão negativa de débitos." };
  }
  const cndValida = cnds.some((d) => d.dataValidade !== null && d.dataValidade >= hojeISO);
  if (cndValida) {
    return { status: "HABILITADO", motivo: "CND enviada e dentro da validade." };
  }
  return { status: "INABILITADO", motivo: "Todas as CNDs enviadas estão vencidas — envie uma CND com validade em dia." };
}
