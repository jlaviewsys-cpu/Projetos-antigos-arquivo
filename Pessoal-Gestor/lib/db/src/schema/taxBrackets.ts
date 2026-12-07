import { pgTable, text, serial, integer, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const taxBracketsTable = pgTable("tax_brackets", {
  id: serial("id").primaryKey(),
  tabela: text("tabela").notNull(),
  ano: integer("ano").notNull(),
  faixaOrdem: integer("faixa_ordem").notNull(),
  valorMinimo: numeric("valor_minimo", { mode: "number" }).notNull(),
  valorMaximo: numeric("valor_maximo", { mode: "number" }),
  aliquota: numeric("aliquota", { mode: "number" }).notNull(),
  deducao: numeric("deducao", { mode: "number" }).notNull(),
});

export const insertTaxBracketSchema = createInsertSchema(
  taxBracketsTable,
).omit({ id: true });
export type InsertTaxBracket = z.infer<typeof insertTaxBracketSchema>;
export type TaxBracket = typeof taxBracketsTable.$inferSelect;
