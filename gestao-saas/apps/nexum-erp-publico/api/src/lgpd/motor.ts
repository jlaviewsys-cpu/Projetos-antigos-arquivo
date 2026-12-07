// api/src/lgpd/motor.ts — R30: anonimização/exclusão lógica de um registro indicado (LGPD).
import type { EntidadeAnonimizavel, ResultadoValidacaoAnonimizacao } from "@gestao/types";

/** Campos com dado pessoal, por entidade — só estes podem ser anonimizados (allowlist de segurança). */
export const CAMPOS_ANONIMIZAVEIS: Record<EntidadeAnonimizavel, string[]> = {
  empregado: ["nome", "matricula"],
  dependente: ["nome"],
  beneficiario: ["nome", "cpf"],
};

const ENTIDADES_VALIDAS: EntidadeAnonimizavel[] = ["empregado", "dependente", "beneficiario"];

export function validarSolicitacaoAnonimizacao(entidade: string, entidadeId: string, campos: string[]): ResultadoValidacaoAnonimizacao {
  if (!ENTIDADES_VALIDAS.includes(entidade as EntidadeAnonimizavel)) {
    return { valido: false, motivo: `Entidade não elegível para anonimização: "${entidade}".` };
  }
  if (!entidadeId.trim()) return { valido: false, motivo: "Informe o registro (id) a anonimizar." };
  if (campos.length === 0) return { valido: false, motivo: "Selecione ao menos 1 campo para anonimizar." };

  const permitidos = CAMPOS_ANONIMIZAVEIS[entidade as EntidadeAnonimizavel];
  const invalidos = campos.filter((c) => !permitidos.includes(c));
  if (invalidos.length > 0) {
    return { valido: false, motivo: `Campo(s) não elegível(is) para "${entidade}": ${invalidos.join(", ")}.` };
  }
  return { valido: true, motivo: "Solicitação válida." };
}
