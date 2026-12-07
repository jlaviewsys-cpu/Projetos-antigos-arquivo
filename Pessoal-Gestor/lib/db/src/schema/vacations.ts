import {
  pgTable,
  text,
  serial,
  integer,
  numeric,
  date,
  timestamp,
} from "drizzle-orm/pg-core";
import { companiesTable } from "./companies";
import { employeesTable } from "./employees";

/**
 * Um registro por período aquisitivo de férias (ciclo de 12 meses a partir
 * da admissão, ou do fim do ciclo anterior). Ciclos são gerados
 * automaticamente conforme o tempo de casa avança e ficam "pendente" até
 * que o gozo (concessão) seja registrado. O prazo legal para conceder as
 * férias (período concessivo) é de mais 12 meses após o fim do período
 * aquisitivo — vencido esse prazo sem gozo, a empresa deve pagá-las em
 * dobro (art. 137 da CLT).
 */
export const vacationsTable = pgTable("vacations", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employeesTable.id, { onDelete: "cascade" }),
  employeeNome: text("employee_nome").notNull(),
  companyId: integer("company_id")
    .notNull()
    .references(() => companiesTable.id, { onDelete: "cascade" }),

  periodoAquisitivoInicio: date("periodo_aquisitivo_inicio", { mode: "string" }).notNull(),
  periodoAquisitivoFim: date("periodo_aquisitivo_fim", { mode: "string" }).notNull(),
  limiteConcessivo: date("limite_concessivo", { mode: "string" }).notNull(),

  status: text("status").notNull().default("pendente"), // pendente | gozada

  dataInicioGozo: date("data_inicio_gozo", { mode: "string" }),
  dataFimGozo: date("data_fim_gozo", { mode: "string" }),
  diasGozados: integer("dias_gozados"),
  diasAbono: integer("dias_abono"), // dias vendidos (abono pecuniário, máx. 10)

  valorFerias: numeric("valor_ferias", { mode: "number" }),
  valorTerco: numeric("valor_terco", { mode: "number" }),
  valorAbono: numeric("valor_abono", { mode: "number" }),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Vacation = typeof vacationsTable.$inferSelect;
