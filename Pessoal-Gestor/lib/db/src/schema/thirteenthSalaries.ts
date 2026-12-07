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
 * Cálculo do 13º salário por funcionário, gerado em lote por empresa/ano.
 * A parcela "primeira" é uma antecipação de 50% do valor proporcional,
 * paga até 30/11, sem descontos de INSS/IRRF (que incidem integralmente
 * sobre o 13º apenas na "segunda" parcela, com prazo até 20/12). A opção
 * "integral" representa o pagamento em parcela única.
 */
export const thirteenthSalariesTable = pgTable("thirteenth_salaries", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id")
    .notNull()
    .references(() => companiesTable.id, { onDelete: "cascade" }),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employeesTable.id, { onDelete: "cascade" }),
  employeeNome: text("employee_nome").notNull(),

  anoReferencia: integer("ano_referencia").notNull(),
  tipoParcela: text("tipo_parcela").notNull(), // primeira | segunda | integral
  mesesTrabalhados: integer("meses_trabalhados").notNull(),
  salarioBase: numeric("salario_base", { mode: "number" }).notNull(),

  valorBrutoTotal: numeric("valor_bruto_total", { mode: "number" }).notNull(),
  valorAdiantamento: numeric("valor_adiantamento", { mode: "number" }),
  baseInss: numeric("base_inss", { mode: "number" }),
  valorInss: numeric("valor_inss", { mode: "number" }),
  baseIrrf: numeric("base_irrf", { mode: "number" }),
  valorIrrf: numeric("valor_irrf", { mode: "number" }),
  valorParcela: numeric("valor_parcela", { mode: "number" }).notNull(),
  valorLiquido: numeric("valor_liquido", { mode: "number" }).notNull(),

  status: text("status").notNull().default("calculado"), // calculado | pago
  dataPagamento: date("data_pagamento", { mode: "string" }),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type ThirteenthSalary = typeof thirteenthSalariesTable.$inferSelect;
