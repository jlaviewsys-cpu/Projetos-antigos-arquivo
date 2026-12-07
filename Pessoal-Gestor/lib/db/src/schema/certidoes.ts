import {
  pgTable,
  text,
  serial,
  integer,
  date,
  timestamp,
} from "drizzle-orm/pg-core";
import { companiesTable } from "./companies";

export const certidoesTable = pgTable("certidoes", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id")
    .notNull()
    .references(() => companiesTable.id, { onDelete: "cascade" }),
  tipo: text("tipo").notNull(),
  esfera: text("esfera").notNull(),
  orgaoEmissor: text("orgao_emissor").notNull(),
  status: text("status").notNull(),
  dataEmissao: date("data_emissao", { mode: "string" }),
  dataValidade: date("data_validade", { mode: "string" }),
  numeroDocumento: text("numero_documento"),
  observacoes: text("observacoes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Certidao = typeof certidoesTable.$inferSelect;
