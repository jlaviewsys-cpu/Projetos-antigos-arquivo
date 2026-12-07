import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, certidoesTable, companiesTable } from "@workspace/db";
import {
  ListCertidoesQueryParams,
  CreateCertidaoBody,
  GetCertidaoParams,
  UpdateCertidaoParams,
  UpdateCertidaoBody,
  DeleteCertidaoParams,
  GetCertidaoResponse,
  ListCertidoesResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

/** Enriquece certidão com o nome da empresa para a resposta. */
async function withCompanyNome(certidao: typeof certidoesTable.$inferSelect) {
  const [company] = await db
    .select({ razaoSocial: companiesTable.razaoSocial })
    .from(companiesTable)
    .where(eq(companiesTable.id, certidao.companyId));
  return { ...certidao, companyNome: company?.razaoSocial ?? "" };
}

router.get("/certidoes", async (req, res): Promise<void> => {
  const query = ListCertidoesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { companyId, esfera, status } = query.data;

  const filters = [
    companyId ? eq(certidoesTable.companyId, companyId) : undefined,
    esfera ? eq(certidoesTable.esfera, esfera) : undefined,
    status ? eq(certidoesTable.status, status) : undefined,
  ].filter(Boolean) as Parameters<typeof and>;

  const rows = await db
    .select()
    .from(certidoesTable)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(certidoesTable.updatedAt));

  // Enrich with company name via a single JOIN-style query
  const companies = await db.select().from(companiesTable);
  const companyMap = new Map(companies.map((c) => [c.id, c.razaoSocial]));

  const enriched = rows.map((r) => ({
    ...r,
    companyNome: companyMap.get(r.companyId) ?? "",
  }));

  res.json(ListCertidoesResponse.parse(enriched));
});

router.post("/certidoes", async (req, res): Promise<void> => {
  const parsed = CreateCertidaoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { dataEmissao, dataValidade, ...rest } = parsed.data;
  const [row] = await db
    .insert(certidoesTable)
    .values({
      ...rest,
      dataEmissao: dataEmissao ? (dataEmissao as unknown as Date).toISOString().slice(0, 10) : null,
      dataValidade: dataValidade
        ? (dataValidade as unknown as Date).toISOString().slice(0, 10)
        : null,
    })
    .returning();

  res.status(201).json(GetCertidaoResponse.parse(await withCompanyNome(row)));
});

router.get("/certidoes/:id", async (req, res): Promise<void> => {
  const params = GetCertidaoParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [row] = await db
    .select()
    .from(certidoesTable)
    .where(eq(certidoesTable.id, params.data.id));

  if (!row) {
    res.status(404).json({ error: "Certidão não encontrada" });
    return;
  }

  res.json(GetCertidaoResponse.parse(await withCompanyNome(row)));
});

router.patch("/certidoes/:id", async (req, res): Promise<void> => {
  const params = UpdateCertidaoParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateCertidaoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { dataEmissao, dataValidade, ...rest } = parsed.data;

  const updateData: Record<string, unknown> = { ...rest, updatedAt: new Date() };
  if (dataEmissao !== undefined) {
    updateData.dataEmissao = dataEmissao
      ? (dataEmissao as unknown as Date).toISOString().slice(0, 10)
      : null;
  }
  if (dataValidade !== undefined) {
    updateData.dataValidade = dataValidade
      ? (dataValidade as unknown as Date).toISOString().slice(0, 10)
      : null;
  }

  const [row] = await db
    .update(certidoesTable)
    .set(updateData)
    .where(eq(certidoesTable.id, params.data.id))
    .returning();

  if (!row) {
    res.status(404).json({ error: "Certidão não encontrada" });
    return;
  }

  res.json(GetCertidaoResponse.parse(await withCompanyNome(row)));
});

router.delete("/certidoes/:id", async (req, res): Promise<void> => {
  const params = DeleteCertidaoParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [row] = await db
    .delete(certidoesTable)
    .where(eq(certidoesTable.id, params.data.id))
    .returning();

  if (!row) {
    res.status(404).json({ error: "Certidão não encontrada" });
    return;
  }

  res.sendStatus(204);
});

export default router;
