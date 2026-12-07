import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, guiasTable } from "@workspace/db";
import {
  CreateGuiaBody,
  ListGuiasQueryParams,
  GetGuiaParams,
  DeleteGuiaParams,
  GenerateGuiaParams,
  GetGuiaResponse,
  ListGuiasResponse,
  GenerateGuiaResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/guias", async (req, res): Promise<void> => {
  const query = ListGuiasQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const conditions = [];
  if (query.data.companyId != null) {
    conditions.push(eq(guiasTable.companyId, query.data.companyId));
  }
  if (query.data.tipo != null) {
    conditions.push(eq(guiasTable.tipo, query.data.tipo));
  }

  const guias = await db
    .select()
    .from(guiasTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(guiasTable.competencia);

  res.json(ListGuiasResponse.parse(guias));
});

router.post("/guias", async (req, res): Promise<void> => {
  const parsed = CreateGuiaBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [guia] = await db
    .insert(guiasTable)
    .values({
      ...parsed.data,
      dataVencimento: parsed.data.dataVencimento
        ? parsed.data.dataVencimento.toISOString().slice(0, 10)
        : undefined,
    })
    .returning();

  res.status(201).json(GetGuiaResponse.parse(guia));
});

router.get("/guias/:id", async (req, res): Promise<void> => {
  const params = GetGuiaParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [guia] = await db.select().from(guiasTable).where(eq(guiasTable.id, params.data.id));

  if (!guia) {
    res.status(404).json({ error: "Guia não encontrada" });
    return;
  }

  res.json(GetGuiaResponse.parse(guia));
});

router.delete("/guias/:id", async (req, res): Promise<void> => {
  const params = DeleteGuiaParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [guia] = await db
    .delete(guiasTable)
    .where(eq(guiasTable.id, params.data.id))
    .returning();

  if (!guia) {
    res.status(404).json({ error: "Guia não encontrada" });
    return;
  }

  res.sendStatus(204);
});

router.post("/guias/:id/generate", async (req, res): Promise<void> => {
  const params = GenerateGuiaParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [guia] = await db.select().from(guiasTable).where(eq(guiasTable.id, params.data.id));

  if (!guia) {
    res.status(404).json({ error: "Guia não encontrada" });
    return;
  }

  // Simula a geração do arquivo/código de barras: como não há certificado
  // digital configurado, a transmissão real ao governo é manual.
  const valorSimulado = round2(500 + Math.random() * 4500);
  const codigoBarras = generateBarcode(guia.tipo, guia.competencia, guia.id);

  const [updated] = await db
    .update(guiasTable)
    .set({
      status: "gerada",
      valor: valorSimulado,
      codigoBarras,
      dataGeracao: new Date(),
    })
    .where(eq(guiasTable.id, guia.id))
    .returning();

  res.json(GenerateGuiaResponse.parse(updated));
});

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function generateBarcode(tipo: string, competencia: string, id: number): string {
  const prefixo = tipo === "dctfweb" ? "858" : "859";
  const competenciaNum = competencia.replace("-", "");
  const sequencial = String(id).padStart(6, "0");
  const digitos = Array.from({ length: 44 - prefixo.length - competenciaNum.length - sequencial.length }, () =>
    Math.floor(Math.random() * 10),
  ).join("");
  return `${prefixo}${competenciaNum}${sequencial}${digitos}`;
}

export default router;
