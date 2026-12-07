import { Router, type IRouter } from "express";
import { and, eq, gte, lte } from "drizzle-orm";
import { db, timeEntriesTable, employeesTable } from "@workspace/db";
import { CreateTimeEntryBody, ImportRepFileBody } from "@workspace/api-zod";
import { requireStaff, scopeToOwnEmployee } from "../middlewares/auth";

const router: IRouter = Router();

function toMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function computeHours(e: { entrada?: string | null; saidaAlmoco?: string | null; voltaAlmoco?: string | null; saida?: string | null }): number | null {
  const ent = toMinutes(e.entrada);
  const sai = toMinutes(e.saida);
  if (ent == null || sai == null) return null;
  let total = sai - ent;
  const sa = toMinutes(e.saidaAlmoco);
  const va = toMinutes(e.voltaAlmoco);
  if (sa != null && va != null) total -= va - sa;
  return Math.round((total / 60) * 100) / 100;
}

router.get("/time-entries", scopeToOwnEmployee, async (req, res): Promise<void> => {
  const conditions = [];
  const employeeId = Number(req.query.employeeId);
  if (Number.isFinite(employeeId) && req.query.employeeId !== undefined) {
    conditions.push(eq(timeEntriesTable.employeeId, employeeId));
  }
  if (typeof req.query.competencia === "string" && /^\d{4}-\d{2}$/.test(req.query.competencia)) {
    const [y, m] = req.query.competencia.split("-").map(Number);
    const start = `${req.query.competencia}-01`;
    const end = new Date(y, m, 0).toISOString().slice(0, 10);
    conditions.push(gte(timeEntriesTable.data, start), lte(timeEntriesTable.data, end));
  }
  const entries = await db
    .select()
    .from(timeEntriesTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(timeEntriesTable.data);
  res.json(entries);
});

router.post("/time-entries", requireStaff, async (req, res): Promise<void> => {
  const parsed = CreateTimeEntryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const data = {
    ...parsed.data,
    data: parsed.data.data.toISOString().slice(0, 10),
    horasTrabalhadas: computeHours(parsed.data),
    origem: "manual",
  };
  const [entry] = await db.insert(timeEntriesTable).values(data).returning();
  res.status(201).json(entry);
});

router.delete("/time-entries/:id", requireStaff, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [entry] = await db.delete(timeEntriesTable).where(eq(timeEntriesTable.id, id)).returning();
  if (!entry) {
    res.status(404).json({ error: "Registro não encontrado" });
    return;
  }
  res.sendStatus(204);
});

/**
 * Importa arquivo AFD (Portaria 671) do REP DIXI - IREP BIO i4.
 * Registros tipo 3 (marcação de ponto): NSR(9) + tipo(1) + DDMMAAAA(8) + HHMM(4) + PIS(12)
 */
router.post("/time-entries/import-rep", requireStaff, async (req, res): Promise<void> => {
  const parsed = ImportRepFileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const employees = await db.select().from(employeesTable);
  const byPis = new Map(employees.filter((e) => e.pis).map((e) => [e.pis!.replace(/\D/g, ""), e.id]));

  const marks = new Map<string, { employeeId: number; data: string; times: string[] }>();
  const mensagens: string[] = [];
  let ignorados = 0;

  for (const raw of parsed.data.conteudo.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.length < 34 || line[9] !== "3") continue;
    const dd = line.slice(10, 12), mm = line.slice(12, 14), yyyy = line.slice(14, 18);
    const hh = line.slice(18, 20), min = line.slice(20, 22);
    const d = Number(dd), m = Number(mm), y = Number(yyyy), h = Number(hh), mi = Number(min);
    if (!(y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31 && h >= 0 && h <= 23 && mi >= 0 && mi <= 59)) {
      ignorados++;
      if (mensagens.length < 10) mensagens.push(`Marcação com data/hora inválida ignorada: ${line.slice(0, 22)}`);
      continue;
    }
    const pis = line.slice(22, 34).replace(/\D/g, "");
    const employeeId = byPis.get(pis);
    if (!employeeId) {
      ignorados++;
      if (mensagens.length < 10) mensagens.push(`PIS ${pis} não encontrado no cadastro`);
      continue;
    }
    const data = `${yyyy}-${mm}-${dd}`;
    const key = `${employeeId}|${data}`;
    if (!marks.has(key)) marks.set(key, { employeeId, data, times: [] });
    marks.get(key)!.times.push(`${hh}:${min}`);
  }

  let importados = 0;
  for (const { employeeId, data, times } of marks.values()) {
    times.sort();
    if (times.length > 4 && mensagens.length < 10) {
      mensagens.push(`${data}: ${times.length} marcações no dia — consideradas a 1ª, 2ª, 3ª e a última`);
    }
    const [entrada, saidaAlmoco, voltaAlmoco, saida] =
      times.length >= 4 ? [times[0], times[1], times[2], times[times.length - 1]] :
      times.length === 3 ? [times[0], times[1], times[2], null] :
      times.length === 2 ? [times[0], null, null, times[1]] :
      [times[0], null, null, null];

    // substitui lançamento existente do mesmo dia importado do REP
    await db.delete(timeEntriesTable).where(
      and(eq(timeEntriesTable.employeeId, employeeId), eq(timeEntriesTable.data, data), eq(timeEntriesTable.origem, "rep")),
    );
    const values = { employeeId, data, entrada, saidaAlmoco, voltaAlmoco, saida, origem: "rep" as const };
    await db.insert(timeEntriesTable).values({ ...values, horasTrabalhadas: computeHours(values) });
    importados++;
  }

  res.json({ importados, ignorados, mensagens });
});

export default router;
