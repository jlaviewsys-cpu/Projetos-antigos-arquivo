import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, esocialEventsTable, employeesTable, companiesTable } from "@workspace/db";
import {
  CreateEsocialEventBody,
  ListEsocialEventsQueryParams,
  GetEsocialEventParams,
  DeleteEsocialEventParams,
  SendEsocialEventParams,
  GetEsocialEventResponse,
  ListEsocialEventsResponse,
  SendEsocialEventResponse,
} from "@workspace/api-zod";
import { decryptSecret } from "../lib/certCrypto";
import {
  assinarXmlEvento,
  transmitirLoteEsocial,
  baixarEValidarCertificado,
  CertificadoA1Error,
  type AmbienteEsocial,
} from "../lib/esocialTransmission";

const router: IRouter = Router();

router.get("/esocial-events", async (req, res): Promise<void> => {
  const query = ListEsocialEventsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const conditions = [];
  if (query.data.companyId != null) {
    conditions.push(eq(esocialEventsTable.companyId, query.data.companyId));
  }
  if (query.data.status != null) {
    conditions.push(eq(esocialEventsTable.status, query.data.status));
  }

  const events = await db
    .select()
    .from(esocialEventsTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(esocialEventsTable.createdAt);

  res.json(ListEsocialEventsResponse.parse(events));
});

router.post("/esocial-events", async (req, res): Promise<void> => {
  const parsed = CreateEsocialEventBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  let employeeNome: string | null = null;
  if (parsed.data.employeeId != null) {
    const [employee] = await db
      .select()
      .from(employeesTable)
      .where(eq(employeesTable.id, parsed.data.employeeId));
    employeeNome = employee?.nome ?? null;
  }

  const [event] = await db
    .insert(esocialEventsTable)
    .values({ ...parsed.data, employeeNome: employeeNome ?? undefined })
    .returning();

  res.status(201).json(GetEsocialEventResponse.parse(event));
});

router.get("/esocial-events/:id", async (req, res): Promise<void> => {
  const params = GetEsocialEventParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [event] = await db
    .select()
    .from(esocialEventsTable)
    .where(eq(esocialEventsTable.id, params.data.id));

  if (!event) {
    res.status(404).json({ error: "Evento não encontrado" });
    return;
  }

  res.json(GetEsocialEventResponse.parse(event));
});

router.delete("/esocial-events/:id", async (req, res): Promise<void> => {
  const params = DeleteEsocialEventParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [event] = await db
    .delete(esocialEventsTable)
    .where(eq(esocialEventsTable.id, params.data.id))
    .returning();

  if (!event) {
    res.status(404).json({ error: "Evento não encontrado" });
    return;
  }

  res.sendStatus(204);
});

router.post("/esocial-events/:id/send", async (req, res): Promise<void> => {
  const params = SendEsocialEventParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [event] = await db
    .select()
    .from(esocialEventsTable)
    .where(eq(esocialEventsTable.id, params.data.id));

  if (!event) {
    res.status(404).json({ error: "Evento não encontrado" });
    return;
  }

  const [company] = await db
    .select()
    .from(companiesTable)
    .where(eq(companiesTable.id, event.companyId));

  if (!company?.certificadoA1ObjectPath || !company.certificadoA1SenhaCifrada) {
    res.status(400).json({
      error:
        "Esta empresa não possui um certificado digital A1 cadastrado. Cadastre o certificado em Empresas antes de transmitir eventos ao eSocial.",
    });
    return;
  }

  const xmlGerado = `<eSocial><evento tipo="${event.tipo}" id="${event.id}" competencia="${
    event.competencia ?? ""
  }"/></eSocial>`;

  let senha: string;
  try {
    senha = decryptSecret({
      cifrado: company.certificadoA1SenhaCifrada,
      iv: company.certificadoA1SenhaIv!,
      tag: company.certificadoA1SenhaTag!,
    });
  } catch (err) {
    req.log.error({ err }, "Falha ao decifrar a senha do certificado A1");
    res.status(400).json({
      error:
        "Não foi possível decifrar a senha do certificado A1 cadastrado. Cadastre o certificado novamente.",
    });
    return;
  }

  let pfxBuffer: Buffer;
  try {
    const validado = await baixarEValidarCertificado(
      company.certificadoA1ObjectPath,
      senha,
    );
    pfxBuffer = validado.pfxBuffer;
  } catch (err) {
    const mensagem =
      err instanceof CertificadoA1Error
        ? err.message
        : "Falha ao baixar/validar o certificado A1 cadastrado.";
    await db
      .update(esocialEventsTable)
      .set({ status: "erro", mensagemErro: mensagem })
      .where(eq(esocialEventsTable.id, event.id));
    res.status(400).json({ error: mensagem });
    return;
  }

  let xmlAssinado: string;
  try {
    xmlAssinado = assinarXmlEvento(xmlGerado, pfxBuffer, senha);
  } catch (err) {
    const mensagem =
      err instanceof CertificadoA1Error
        ? err.message
        : "Falha ao assinar o XML do evento com o certificado A1.";
    await db
      .update(esocialEventsTable)
      .set({ status: "erro", mensagemErro: mensagem })
      .where(eq(esocialEventsTable.id, event.id));
    res.status(400).json({ error: mensagem });
    return;
  }

  const ambiente = (company.certificadoA1Ambiente ?? "restrita") as AmbienteEsocial;
  const resultado = await transmitirLoteEsocial({
    xmlAssinado,
    ambiente,
    pfxBuffer,
    senha,
  });

  if (!resultado.sucesso) {
    const [errored] = await db
      .update(esocialEventsTable)
      .set({
        status: "erro",
        xmlGerado: xmlAssinado,
        mensagemErro: resultado.mensagem,
      })
      .where(eq(esocialEventsTable.id, event.id))
      .returning();
    req.log.warn({ resultado }, "Falha na transmissão ao eSocial");
    res.status(502).json({
      error: resultado.mensagem,
      detalhe: resultado.respostaBruta ?? null,
    });
    void errored;
    return;
  }

  const protocolo =
    resultado.protocolo ?? `PROT-${event.tipo.toUpperCase()}-${event.id}-${Date.now()}`;

  const [updated] = await db
    .update(esocialEventsTable)
    .set({
      status: "enviado",
      protocolo,
      xmlGerado: xmlAssinado,
      mensagemErro: null,
      dataEnvio: new Date(),
    })
    .where(eq(esocialEventsTable.id, event.id))
    .returning();

  res.json(SendEsocialEventResponse.parse(updated));
});

export default router;
