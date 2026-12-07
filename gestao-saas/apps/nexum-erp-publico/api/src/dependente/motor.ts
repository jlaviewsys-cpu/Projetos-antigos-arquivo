// api/src/dependente/motor.ts — R13: cadastro de dependente do empregado.
import type { ParentescoDependente, ResultadoValidacaoDependente } from "@gestao/types";

const PARENTESCOS_VALIDOS: ParentescoDependente[] = ["FILHO", "CONJUGE", "ENTEADO", "OUTRO"];

export function validarDependente(nome: string, dataNascimento: string, parentesco: string): ResultadoValidacaoDependente {
  if (!nome.trim()) return { valido: false, motivo: "Informe o nome do dependente." };
  if (!PARENTESCOS_VALIDOS.includes(parentesco as ParentescoDependente)) {
    return { valido: false, motivo: `Parentesco inválido: "${parentesco}".` };
  }
  const nascimento = new Date(dataNascimento + "T00:00:00");
  if (Number.isNaN(nascimento.getTime())) return { valido: false, motivo: "Data de nascimento inválida." };
  if (nascimento.getTime() > Date.now()) return { valido: false, motivo: "Data de nascimento não pode estar no futuro." };
  return { valido: true, motivo: "Dependente válido." };
}

/** Idade em anos completos na data de hoje — calculada, nunca hardcoded (cláusula 5.5). */
export function calcularIdade(dataNascimento: string, hoje: Date = new Date()): number {
  const nascimento = new Date(dataNascimento + "T00:00:00");
  let idade = hoje.getFullYear() - nascimento.getFullYear();
  const aindaNaoFezAniversario =
    hoje.getMonth() < nascimento.getMonth() || (hoje.getMonth() === nascimento.getMonth() && hoje.getDate() < nascimento.getDate());
  if (aindaNaoFezAniversario) idade -= 1;
  return idade;
}
