import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, taxBracketsTable } from "@workspace/db";
import {
  CreateTaxBracketBody,
  UpdateTaxBracketBody,
  UpdateTaxBracketParams,
  DeleteTaxBracketParams,
  ListTaxBracketsQueryParams,
  ListTaxBracketsResponse,
  CreateTaxBracketResponse,
  UpdateTaxBracketResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/tax-brackets", async (req, res): Promise<void> => {
  const query = ListTaxBracketsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const conditions = [];
  if (query.data.tabela != null) {
    conditions.push(eq(taxBracketsTable.tabela, query.data.tabela));
  }
  if (query.data.ano != null) {
    conditions.push(eq(taxBracketsTable.ano, query.data.ano));
  }

  const brackets = await db
    .select()
    .from(taxBracketsTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(taxBracketsTable.tabela, taxBracketsTable.ano, taxBracketsTable.faixaOrdem);

  res.json(ListTaxBracketsResponse.parse(brackets));
});

router.post("/tax-brackets", async (req, res): Promise<void> => {
  const parsed = CreateTaxBracketBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [bracket] = await db
    .insert(taxBracketsTable)
    .values(parsed.data)
    .returning();

  res.status(201).json(CreateTaxBracketResponse.parse(bracket));
});

router.patch("/tax-brackets/:id", async (req, res): Promise<void> => {
  const params = UpdateTaxBracketParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTaxBracketBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [bracket] = await db
    .update(taxBracketsTable)
    .set(parsed.data)
    .where(eq(taxBracketsTable.id, params.data.id))
    .returning();

  if (!bracket) {
    res.status(404).json({ error: "Faixa não encontrada" });
    return;
  }

  res.json(UpdateTaxBracketResponse.parse(bracket));
});

router.delete("/tax-brackets/:id", async (req, res): Promise<void> => {
  const params = DeleteTaxBracketParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [bracket] = await db
    .delete(taxBracketsTable)
    .where(eq(taxBracketsTable.id, params.data.id))
    .returning();

  if (!bracket) {
    res.status(404).json({ error: "Faixa não encontrada" });
    return;
  }

  res.sendStatus(204);
});

export default router;
