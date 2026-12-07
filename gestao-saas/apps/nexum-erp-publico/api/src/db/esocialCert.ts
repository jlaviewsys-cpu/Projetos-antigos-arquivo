// apps/api/src/db/esocialCert.ts — carga da configuração do eSocial (R03/R15).
// Duas peças independentes, de propósito diferente:
//   - identificacaoEmpregador(): só o CNPJ, necessário pra GERAR o XML do evento.
//     Sem isso não dá nem pra montar o XML (nada a mostrar na tela).
//   - certificadoESocial(): o certificado + endpoints, necessário só pra ENVIAR.
//     Pode faltar sem impedir a geração — é assim que a tela consegue mostrar
//     "XML gerado, mas não enviado (certificado não configurado)" em vez de
//     travar tudo esperando o e-CNPJ A1 chegar.
// Mesma convenção de segredo do supabaseAdmin.ts: nunca lança, devolve `null`.
// O arquivo .pfx NUNCA fica no repositório (docs/CONTAS.md) — só o caminho dele
// no disco do usuário, via ESOCIAL_CERT_PFX_PATH em .env.local (gitignored).
import { readFileSync } from "node:fs";

export function identificacaoEmpregador(): string | null {
  return process.env.ESOCIAL_CNPJ_EMPREGADOR ?? null;
}

export interface CertificadoESocial {
  pfx: Buffer;
  senha: string;
  urlEnvio: string;
  urlConsulta: string;
}

let certificado: CertificadoESocial | null | undefined;

export function certificadoESocial(): CertificadoESocial | null {
  if (certificado !== undefined) return certificado;

  const pfxPath = process.env.ESOCIAL_CERT_PFX_PATH;
  const senha = process.env.ESOCIAL_CERT_SENHA;
  const urlEnvio = process.env.ESOCIAL_URL_ENVIO;
  const urlConsulta = process.env.ESOCIAL_URL_CONSULTA;

  if (!pfxPath || !senha || !urlEnvio || !urlConsulta) {
    console.warn(
      "[esocialCert] Certificado do eSocial ausente — envio ao webservice desligado (ver apps/api/.env.example)."
    );
    certificado = null;
    return certificado;
  }

  try {
    const pfx = readFileSync(pfxPath);
    certificado = { pfx, senha, urlEnvio, urlConsulta };
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : "erro desconhecido";
    console.warn(`[esocialCert] Falha ao ler o arquivo .pfx em "${pfxPath}": ${mensagem}`);
    certificado = null;
  }

  return certificado;
}
