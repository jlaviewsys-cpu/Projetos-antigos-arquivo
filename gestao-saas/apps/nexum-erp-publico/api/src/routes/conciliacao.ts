// POST /api/conciliacao/importar — R18: recebe o conteúdo de um OFX desconhecido,
// parseia e devolve os lançamentos com categorização automática explicada.
// Corpo: text/plain (conteúdo bruto do OFX) ou JSON { "ofx": "..." }.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { conciliacaoBancoAdapter, ErroOFX } from "../../../integrations/banco/index.js";
import type { ApiResponse } from "@gestao/types";
import { persistirConciliacao, type ResultadoImportacaoOFX } from "../conciliacao/persistencia.js";

export const rotaConciliacao = Router();

/** Resposta da rota: o resultado da importação + o status da persistência (best-effort). */
type RespostaImportacao = ResultadoImportacaoOFX & { persistido: boolean; avisoPersistencia?: string };

rotaConciliacao.post("/importar", async (req: Request, res: Response) => {
  const conteudo =
    typeof req.body === "string"
      ? req.body
      : z.object({ ofx: z.string().min(1) }).safeParse(req.body).success
        ? (req.body as { ofx: string }).ofx
        : "";
  const nomeArquivo =
    typeof req.query.nomeArquivo === "string" ? req.query.nomeArquivo : undefined;

  let resposta: ApiResponse<RespostaImportacao>;
  try {
    const lancamentos = conciliacaoBancoAdapter.parseOFX(conteudo);
    const sugestoes = conciliacaoBancoAdapter.categorizar(lancamentos);
    const resultado: ResultadoImportacaoOFX = {
      totalLancamentos: lancamentos.length,
      somaCreditos: lancamentos.filter((l) => l.valor > 0).reduce((s, l) => s + l.valor, 0),
      somaDebitos: lancamentos.filter((l) => l.valor < 0).reduce((s, l) => s + l.valor, 0),
      sugestoes,
    };

    // Persistência é best-effort: o resultado da importação sempre volta ao usuário, mesmo
    // que o Supabase esteja fora do ar ou sem .env.local configurado (dev local).
    const persistencia = await persistirConciliacao(nomeArquivo, resultado);

    resposta = {
      ok: true,
      data: { ...resultado, persistido: persistencia.persistido, avisoPersistencia: persistencia.motivo },
    };
    // TODO(R18, próximo passo): conciliar contra lançamentos internos (de-para). Ver POC-PLANO.md §4.3.
    return res.status(200).json(resposta);
  } catch (e) {
    const mensagem = e instanceof ErroOFX ? e.message : "Falha inesperada ao processar o arquivo.";
    resposta = { ok: false, error: { codigo: "OFX_INVALIDO", mensagem } };
    return res.status(422).json(resposta);
  }
});
