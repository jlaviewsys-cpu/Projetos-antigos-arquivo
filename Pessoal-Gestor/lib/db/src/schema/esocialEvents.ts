import {
  pgTable,
  text,
  serial,
  integer,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { companiesTable } from "./companies";
import { employeesTable } from "./employees";

export const esocialEventsTable = pgTable("esocial_events", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id")
    .notNull()
    .references(() => companiesTable.id, { onDelete: "cascade" }),
  employeeId: integer("employee_id").references(() => employeesTable.id, {
    onDelete: "set null",
  }),
  employeeNome: text("employee_nome"),
  tipo: text("tipo").notNull(),
  competencia: text("competencia"),
  status: text("status").notNull().default("pendente"),
  protocolo: text("protocolo"),
  xmlGerado: text("xml_gerado"),
  assinaturaXmlDsig: text("assinatura_xmldsig"),
  mensagemErro: text("mensagem_erro"),
  dataEnvio: timestamp("data_envio", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertEsocialEventSchema = createInsertSchema(
  esocialEventsTable,
).omit({
  id: true,
  createdAt: true,
  status: true,
  protocolo: true,
  xmlGerado: true,
  assinaturaXmlDsig: true,
  mensagemErro: true,
  dataEnvio: true,
  employeeNome: true,
});
export type InsertEsocialEvent = z.infer<typeof insertEsocialEventSchema>;
export type EsocialEvent = typeof esocialEventsTable.$inferSelect;
