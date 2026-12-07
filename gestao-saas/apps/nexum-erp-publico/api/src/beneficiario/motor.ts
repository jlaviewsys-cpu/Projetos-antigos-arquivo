// api/src/beneficiario/motor.ts — R12: cadastro de beneficiário e solicitação de reembolso.
import type { ResultadoValidacaoReembolso, TipoBeneficiario } from "@gestao/types";

const TIPOS_VALIDOS: TipoBeneficiario[] = ["TITULAR", "DEPENDENTE"];

/** Valida CPF pelo algoritmo padrão dos dígitos verificadores (nada hardcoded — cláusula 5.5). */
export function validarCpf(cpf: string): boolean {
  const digitos = cpf.replace(/\D/g, "");
  if (digitos.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digitos)) return false;

  function calcularDigito(base: string): number {
    let soma = 0;
    let peso = base.length + 1;
    for (const c of base) {
      soma += Number(c) * peso;
      peso -= 1;
    }
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  }

  const digito1 = calcularDigito(digitos.slice(0, 9));
  const digito2 = calcularDigito(digitos.slice(0, 9) + digito1);
  return digitos.slice(9) === `${digito1}${digito2}`;
}

export function validarBeneficiario(nome: string, cpf: string, tipo: string): ResultadoValidacaoReembolso {
  if (!nome.trim()) return { valido: false, motivo: "Informe o nome do beneficiário." };
  if (!validarCpf(cpf)) return { valido: false, motivo: `CPF inválido: "${cpf}".` };
  if (!TIPOS_VALIDOS.includes(tipo as TipoBeneficiario)) return { valido: false, motivo: `Tipo de beneficiário inválido: "${tipo}".` };
  return { valido: true, motivo: "Beneficiário válido." };
}

export function validarSolicitacaoReembolso(
  descricao: string,
  valor: number,
  documentoNome: string,
  documentoBase64: string
): ResultadoValidacaoReembolso {
  if (!descricao.trim()) return { valido: false, motivo: "Informe a descrição da despesa." };
  if (valor <= 0) return { valido: false, motivo: "O valor do reembolso deve ser maior que zero." };
  if (!documentoNome.trim() || !documentoBase64.trim()) return { valido: false, motivo: "Anexe o documento comprobatório." };
  return { valido: true, motivo: "Solicitação válida." };
}
