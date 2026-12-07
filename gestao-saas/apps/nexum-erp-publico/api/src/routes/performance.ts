// GET /api/performance/* — R36: log de acessos + relatório de tempo de resposta.
import { Router, type Request, type Response } from "express";
import type { EstatisticasResposta, RegistroAcesso } from "@gestao/types";
import { calcularEstatisticas, obterAcessos, obterTodosAcessos } from "../performance/index.js";

export const rotaPerformance = Router();

rotaPerformance.get("/acessos", (req: Request, res: Response) => {
  const limite = req.query.limite ? Number(req.query.limite) : 100;
  return res.json({ ok: true, data: obterAcessos(limite) satisfies RegistroAcesso[] });
});

rotaPerformance.get("/resumo", (_req: Request, res: Response) => {
  return res.json({ ok: true, data: calcularEstatisticas(obterTodosAcessos()) satisfies EstatisticasResposta });
});
