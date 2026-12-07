import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, companiesTable } from "@workspace/db";
import {
  CreateCompanyBody,
  UpdateCompanyBody,
  GetCompanyParams,
  UpdateCompanyParams,
  DeleteCompanyParams,
  UploadCertificadoA1Body,
  UploadCertificadoA1Params,
  DeleteCertificadoA1Params,
  GetCompanyResponse,
  ListCompaniesResponse,
} from "@workspace/api-zod";
import { encryptSecret } from "../lib/certCrypto";
import {
  baixarEValidarCertificado,
  CertificadoA1Error,
} from "../lib/esocialTransmission";

const router: IRouter = Router();

// A resposta pública da empresa nunca deve expor a senha cifrada do
// certificado; expõe só um booleano indicando se já foi configurado.
function toCompanyResponse(company: typeof companiesTable.$inferSelect) {
  const {
    certificadoA1SenhaCifrada,
    certificadoA1SenhaIv,
    certificadoA1SenhaTag,
    certificadoA1ObjectPath,
    ...rest
  } = company;
  return {
    ...rest,
    certificadoA1Configurado: Boolean(certificadoA1ObjectPath),
  };
}

router.get("/companies", async (_req, res): Promise<void> => {
  const companies = await db
    .select()
    .from(companiesTable)
    .orderBy(companiesTable.razaoSocial);
  res.json(ListCompaniesResponse.parse(companies.map(toCompanyResponse)));
});

router.post("/companies", async (req, res): Promise<void> => {
  const parsed = CreateCompanyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { certificadoA1Validade, ...rest } = parsed.data;
  const [company] = await db
    .insert(companiesTable)
    .values({
      ...rest,
      certificadoA1Validade: certificadoA1Validade
        ? certificadoA1Validade.toISOString().slice(0, 10)
        : certificadoA1Validade,
    })
    .returning();

  res.status(201).json(GetCompanyResponse.parse(toCompanyResponse(company)));
});

router.get("/companies/:id", async (req, res): Promise<void> => {
  const params = GetCompanyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [company] = await db
    .select()
    .from(companiesTable)
    .where(eq(companiesTable.id, params.data.id));

  if (!company) {
    res.status(404).json({ error: "Empresa não encontrada" });
    return;
  }

  res.json(GetCompanyResponse.parse(toCompanyResponse(company)));
});

router.patch("/companies/:id", async (req, res): Promise<void> => {
  const params = UpdateCompanyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateCompanyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { certificadoA1Validade, ...rest } = parsed.data;
  const [company] = await db
    .update(companiesTable)
    .set({
      ...rest,
      ...(certificadoA1Validade !== undefined
        ? {
            certificadoA1Validade: certificadoA1Validade
              ? certificadoA1Validade.toISOString().slice(0, 10)
              : certificadoA1Validade,
          }
        : {}),
    })
    .where(eq(companiesTable.id, params.data.id))
    .returning();

  if (!company) {
    res.status(404).json({ error: "Empresa não encontrada" });
    return;
  }

  res.json(GetCompanyResponse.parse(toCompanyResponse(company)));
});

router.post(
  "/companies/:id/certificado-a1",
  async (req, res): Promise<void> => {
    const params = UploadCertificadoA1Params.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const parsed = UploadCertificadoA1Body.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const [existing] = await db
      .select()
      .from(companiesTable)
      .where(eq(companiesTable.id, params.data.id));
    if (!existing) {
      res.status(404).json({ error: "Empresa não encontrada" });
      return;
    }

    let pfxInfo;
    try {
      pfxInfo = await baixarEValidarCertificado(
        parsed.data.objectPath,
        parsed.data.senha,
      );
    } catch (err) {
      if (err instanceof CertificadoA1Error) {
        res.status(400).json({ error: err.message });
        return;
      }
      req.log.error({ err }, "Erro ao validar certificado A1");
      res.status(400).json({
        error:
          "Não foi possível ler o arquivo enviado. Verifique se é um certificado .pfx válido.",
      });
      return;
    }

    const senhaCifrada = encryptSecret(parsed.data.senha);

    const [company] = await db
      .update(companiesTable)
      .set({
        certificadoA1ObjectPath: parsed.data.objectPath,
        certificadoA1SenhaCifrada: senhaCifrada.cifrado,
        certificadoA1SenhaIv: senhaCifrada.iv,
        certificadoA1SenhaTag: senhaCifrada.tag,
        certificadoA1Titular: pfxInfo.certificado.titular,
        certificadoA1Validade: pfxInfo.certificado.validadeIso,
        certificadoA1Ambiente: parsed.data.ambiente ?? existing.certificadoA1Ambiente ?? "restrita",
      })
      .where(eq(companiesTable.id, params.data.id))
      .returning();

    res.json(GetCompanyResponse.parse(toCompanyResponse(company)));
  },
);

router.delete(
  "/companies/:id/certificado-a1",
  async (req, res): Promise<void> => {
    const params = DeleteCertificadoA1Params.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const [company] = await db
      .update(companiesTable)
      .set({
        certificadoA1ObjectPath: null,
        certificadoA1SenhaCifrada: null,
        certificadoA1SenhaIv: null,
        certificadoA1SenhaTag: null,
        certificadoA1Titular: null,
        certificadoA1Validade: null,
      })
      .where(eq(companiesTable.id, params.data.id))
      .returning();

    if (!company) {
      res.status(404).json({ error: "Empresa não encontrada" });
      return;
    }

    res.json(GetCompanyResponse.parse(toCompanyResponse(company)));
  },
);

router.delete("/companies/:id", async (req, res): Promise<void> => {
  const params = DeleteCompanyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [company] = await db
    .delete(companiesTable)
    .where(eq(companiesTable.id, params.data.id))
    .returning();

  if (!company) {
    res.status(404).json({ error: "Empresa não encontrada" });
    return;
  }

  res.sendStatus(204);
});

export default router;
