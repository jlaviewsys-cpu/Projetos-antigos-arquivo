import { pgTable, text, serial, timestamp, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const companiesTable = pgTable("companies", {
  id: serial("id").primaryKey(),
  razaoSocial: text("razao_social").notNull(),
  nomeFantasia: text("nome_fantasia"),
  cnpj: text("cnpj").notNull(),
  inscricaoEstadual: text("inscricao_estadual"),
  cnae: text("cnae"),
  endereco: text("endereco").notNull(),
  cidade: text("cidade").notNull(),
  estado: text("estado").notNull(),
  cep: text("cep").notNull(),
  telefone: text("telefone"),
  email: text("email"),
  regimeTributario: text("regime_tributario").notNull(),
  certificadoA1Titular: text("certificado_a1_titular"),
  certificadoA1Validade: date("certificado_a1_validade", { mode: "string" }),
  certificadoA1Observacoes: text("certificado_a1_observacoes"),
  // Arquivo .pfx (PKCS#12) armazenado no object storage e senha cifrada em repouso
  // (AES-256-GCM, chave derivada de SESSION_SECRET — ver lib/certCrypto.ts no api-server).
  certificadoA1ObjectPath: text("certificado_a1_object_path"),
  certificadoA1SenhaCifrada: text("certificado_a1_senha_cifrada"),
  certificadoA1SenhaIv: text("certificado_a1_senha_iv"),
  certificadoA1SenhaTag: text("certificado_a1_senha_tag"),
  certificadoA1Ambiente: text("certificado_a1_ambiente").default("restrita"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertCompanySchema = createInsertSchema(companiesTable).omit({
  id: true,
  createdAt: true,
});
export type InsertCompany = z.infer<typeof insertCompanySchema>;
export type Company = typeof companiesTable.$inferSelect;
