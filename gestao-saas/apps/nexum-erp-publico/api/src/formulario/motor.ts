// api/src/formulario/motor.ts — R39: form builder genérico. Campos, tipos e respostas vêm
// de dado arbitrário informado na hora (cláusula 5.5) — o motor só valida a estrutura e a
// resposta contra ela, nunca assume um formulário fixo.
import type { CampoFormulario, ResultadoValidacaoFormulario, TipoCampoFormulario } from "@gestao/types";

const TIPOS_VALIDOS: TipoCampoFormulario[] = ["TEXTO", "NUMERO", "DATA", "SELECAO"];

export function validarFormulario(titulo: string, campos: CampoFormulario[]): ResultadoValidacaoFormulario {
  if (!titulo.trim()) return { valido: false, motivo: "Informe o título do formulário." };
  if (campos.length === 0) return { valido: false, motivo: "Adicione ao menos 1 campo ao formulário." };

  for (const campo of campos) {
    if (!campo.rotulo.trim()) return { valido: false, motivo: "Todo campo precisa de um rótulo." };
    if (!TIPOS_VALIDOS.includes(campo.tipo)) return { valido: false, motivo: `Tipo de campo inválido: "${campo.tipo}".` };
    if (campo.tipo === "SELECAO" && (!campo.opcoes || campo.opcoes.length < 2)) {
      return { valido: false, motivo: `Campo "${campo.rotulo}" do tipo Seleção precisa de ao menos 2 opções.` };
    }
  }
  return { valido: true, motivo: "Formulário válido." };
}

export function validarResposta(campos: CampoFormulario[], respostas: Record<string, string>): ResultadoValidacaoFormulario {
  for (const campo of campos) {
    const valor = respostas[campo.id]?.trim() ?? "";

    if (campo.obrigatorio && !valor) {
      return { valido: false, motivo: `O campo "${campo.rotulo}" é obrigatório.` };
    }
    if (!valor) continue; // campo opcional não respondido — ok

    if (campo.tipo === "NUMERO" && Number.isNaN(Number(valor))) {
      return { valido: false, motivo: `O campo "${campo.rotulo}" deve ser um número — recebido "${valor}".` };
    }
    if (campo.tipo === "DATA" && Number.isNaN(new Date(valor).getTime())) {
      return { valido: false, motivo: `O campo "${campo.rotulo}" deve ser uma data válida.` };
    }
    if (campo.tipo === "SELECAO" && !(campo.opcoes ?? []).includes(valor)) {
      return { valido: false, motivo: `O campo "${campo.rotulo}" deve ser uma das opções: ${(campo.opcoes ?? []).join(", ")}.` };
    }
  }
  return { valido: true, motivo: "Resposta válida." };
}
