// R27 — rotas do monitor SIAFEM/SIGEFE (simulado, conforme o edital pede).
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { SiafemSimuladoAdapter } from "../../../integrations/siafem/index.js";
import type { ApiResponse } from "@gestao/types";
import type { StatusIntegracao } from "../../../integrations/siafem/index.js";
import { persistirEnvioSiafem, persistirRetornoSiafem } from "../siafem/persistencia.js";

// Instância única do adapter (fila em memória). A fila continua em memória (é a evidência
// de monitor exigida pelo edital); a persistência no Supabase é só o rastreio pra auditoria.
const siafem = new SiafemSimuladoAdapter(3000);

export const rotaSiafem = Router();

const LiquidacaoSchema = z.object({
  empenho: z.string().min(1),
  valor: z.number(),
  favorecido: z.string().min(1),
  competencia: z.string().min(1),
});

/** Resposta do envio: o status simulado + o status da persistência (best-effort). */
type RespostaEnvio = StatusIntegracao & { persistido: boolean; avisoPersistencia?: string };

rotaSiafem.post("/liquidacoes", async (req: Request, res: Response) => {
  const parse = LiquidacaoSchema.safeParse(req.body);
  if (!parse.success) {
    const resposta: ApiResponse<never> = {
      ok: false,
      error: { codigo: "PAYLOAD_INVALIDO", mensagem: "Envie empenho, valor, favorecido e competencia." },
    };
    return res.status(400).json(resposta);
  }
  const status = await siafem.enviarLiquidacao(parse.data);

  // Persistência é best-effort: o envio simulado sempre acontece, mesmo que o Supabase
  // esteja fora do ar ou sem .env.local configurado (dev local).
  const persistencia = await persistirEnvioSiafem(parse.data, status);

  const resposta: ApiResponse<RespostaEnvio> = {
    ok: true,
    data: { ...status, persistido: persistencia.persistido, avisoPersistencia: persistencia.motivo },
  };
  return res.status(202).json(resposta);
});

rotaSiafem.get("/monitor", async (_req: Request, res: Response) => {
  const fila = await siafem.monitorar();

  // Quando o retorno simulado chega (status deixa de ser 'enviado'), espelha no Supabase.
  // Best-effort e silencioso — chamado a cada poll (2s) pela tela, não pode travar o monitor.
  await Promise.all(fila.map((s) => persistirRetornoSiafem(s)));

  const resposta: ApiResponse<StatusIntegracao[]> = { ok: true, data: fila };
  return res.json(resposta);
});
