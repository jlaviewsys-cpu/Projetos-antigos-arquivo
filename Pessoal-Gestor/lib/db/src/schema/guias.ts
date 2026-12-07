import {
  pgTable,
  text,
  serial,
  integer,
  numeric,
  date,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { companiesTable } from "./companies";

export const guiasTable = pgTable("guias", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id")
    .notNull()
    .references(() => companiesTable.id, { onDelete: "cascade" }),
  tipo: text("tipo").notNull(),
  competencia: text("competencia").notNull(),
  status: text("status").notNull().default("pendente"),
  valor: numeric("valor", { mode: "number" }),
  codigoBarras: text("codigo_barras"),
  dataVencimento: date("data_vencimento", { mode: "string" }),
  dataGeracao: timestamp("data_geracao", { withTimezone: true }),
  observacoes: text("observacoes"),
  parcelas: integer("parcelas"),
  valorParcela: numeric("valor_parcela", { mode: "number" }),
  employeeId: integer("employee_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertGuiaSchema = createInsertSchema(guiasTable).omit({
  id: true,
  createdAt: true,
  status: true,
  valor: true,
  codigoBarras: true,
  dataGeracao: true,
  parcelas: true,
  valorParcela: true,
  employeeId: true,
});
export type InsertGuia = z.infer<typeof insertGuiaSchema>;
export type Guia = typeof guiasTable.$inferSelect;
