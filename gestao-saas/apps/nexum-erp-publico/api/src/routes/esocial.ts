// POST /api/esocial/eventos — R03/R15: recebe tipo (S-1000/S-2220/S-2300) + CPF
// + payload do evento, gera o XML (funciona mesmo sem certificado configurado —
// evidência mínima exigida), tenta assinar+enviar ao webservice de homologação
// se o certificado e-CNPJ A1 estiver configurado, e persiste o resultado. Tudo
// com dado arbitrário (cláusula 5.5) — nada hardcoded. S-1000 (cadastro do
// empregador) não é um requisito em si — é pré-requisito do eSocial: precisa
// ser aceito uma vez por ambiente antes de qualquer outro evento (ver STATUS.md).
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { ApiResponse } from "@gestao/types";
import { ErroESocial, ESocialHomologAdapter, type EventoESocial } from "../../../integrations/esocial/index.js";
import { certificadoESocial, identificacaoEmpregador } from "../db/esocialCert.js";
import { atualizarStatusEnvio, listarEventos, persistirEventoGerado } from "../esocial/persistencia.js";

export const rotaESocial = Router();

const corpoSchema = z.object({
  tipo: z.enum(["S-1000", "S-2220", "S-2300"]),
  cpf: z.string(), // vazio para S-1000 (evento do empregador, sem CPF de trabalhador)
  payload: z.record(z.unknown()),
});

interface RespostaEvento {
  xml: string;
  persistido: boolean;
  avisoPersistencia?: string;
  status: "gerado" | "enviado" | "rejeitado";
  protocolo?: string;
  mensagemEnvio?: string;
}

rotaESocial.post("/eventos", async (req: Request, res: Response) => {
  const parsed = corpoSchema.safeParse(req.body);
  if (!parsed.success) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: { codigo: "ENTRADA_INVALIDA", mensagem: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
    };
    return res.status(400).json(resp);
  }

  const cnpjEmpregador = identificacaoEmpregador();
  if (!cnpjEmpregador) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: { codigo: "CNPJ_EMPREGADOR_NAO_CONFIGURADO", mensagem: "ESOCIAL_CNPJ_EMPREGADOR não configurado — não é possível montar o evento (ver apps/api/.env.example)." },
    };
    return res.status(503).json(resp);
  }

  const cert = certificadoESocial();
  const adapter = new ESocialHomologAdapter({
    cnpjEmpregador,
    pfx: cert?.pfx,
    senha: cert?.senha,
    urlEnvio: cert?.urlEnvio,
    urlConsulta: cert?.urlConsulta,
  });

  const evento: EventoESocial = { tipo: parsed.data.tipo, cpf: parsed.data.cpf, payload: parsed.data.payload };

  let xml: string;
  try {
    xml = await adapter.gerarXml(evento);
  } catch (e) {
    const mensagem = e instanceof ErroESocial ? e.message : "Falha ao gerar o XML do evento.";
    const resp: ApiResponse<never> = { ok: false, error: { codigo: "ERRO_GERACAO_XML", mensagem } };
    return res.status(422).json(resp);
  }

  const persistencia = await persistirEventoGerado(evento, xml);

  let status: RespostaEvento["status"] = "gerado";
  let protocolo: string | undefined;
  let mensagemEnvio: string | undefined;

  try {
    const recibo = await adapter.enviar(xml);
    status = recibo.status === "rejeitado" ? "rejeitado" : "enviado";
    protocolo = recibo.protocolo;
    mensagemEnvio = recibo.mensagem;
    if (persistencia.eventoId) await atualizarStatusEnvio(persistencia.eventoId, status, { protocolo, mensagem: mensagemEnvio });
  } catch (e) {
    // Certificado ausente é o caso esperado até o e-CNPJ A1 chegar — não é erro
    // da rota, é estado normal do sistema (ver STATUS.md). Outras falhas de
    // transporte também caem aqui, com o motivo explicado na resposta.
    mensagemEnvio = e instanceof ErroESocial ? e.message : "Falha inesperada ao enviar ao eSocial.";
  }

  const resp: ApiResponse<RespostaEvento> = {
    ok: true,
    data: {
      xml,
      persistido: persistencia.persistido,
      avisoPersistencia: persistencia.motivo,
      status,
      protocolo,
      mensagemEnvio,
    },
  };
  return res.status(200).json(resp);
});

rotaESocial.get("/eventos", async (_req: Request, res: Response) => {
  const eventos = await listarEventos();
  const resp: ApiResponse<Awaited<ReturnType<typeof listarEventos>>> = { ok: true, data: eventos };
  return res.json(resp);
});
