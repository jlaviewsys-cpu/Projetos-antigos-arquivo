// integrations/esocial — Adapter do eSocial (R03, R15).
// A PoC exige gerar o evento e ENVIAR ao ambiente de HOMOLOGAÇÃO do eSocial,
// com evidência de envio na tela. Dono: Nilton (transporte) + Sócio (dados do evento).

export type TipoEventoESocial =
  | "S-1000" // Informações do empregador — pré-requisito: 1º evento em cada ambiente
  | "S-2220" // Exame ocupacional / monitoramento da saúde (R03)
  | "S-2300" // Trabalhador sem vínculo — estagiário (R15)
  | "S-1200"; // Remuneração (folha)

export interface EventoESocial {
  tipo: TipoEventoESocial;
  cpf: string;
  payload: Record<string, unknown>;
}

export interface ReciboESocial {
  protocolo: string;
  status: "enviado" | "processado" | "rejeitado";
  recebidoEm: string; // ISO
  mensagem?: string;
}

/** Contrato que os módulos de RH usam. Implementado por ESocialHomologAdapter. */
export interface ESocialAdapter {
  gerarXml(evento: EventoESocial): Promise<string>;
  enviar(xml: string): Promise<ReciboESocial>;
  consultarStatus(protocolo: string): Promise<ReciboESocial>;
}

export { ErroESocial } from "./erros.js";
export { gerarXmlS1000, gerarXmlS2220, gerarXmlS2300, gerarIdEvento } from "./xml.js";
export type { DadosS1000, DadosS2220, DadosS2300, TipoExameOcupacional, ResultadoExame } from "./xml.js";
export { assinarXml, extrairCredencial, verificarAssinatura } from "./assinatura.js";
export type { CredencialESocial } from "./assinatura.js";
export { ESocialHomologAdapter } from "./homolog.js";
export type { ConfigESocialHomolog } from "./homolog.js";
