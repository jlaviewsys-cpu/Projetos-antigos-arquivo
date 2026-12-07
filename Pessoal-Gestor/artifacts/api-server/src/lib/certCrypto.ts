import crypto from "node:crypto";

/**
 * Cifra/decifra a senha do certificado digital A1 em repouso.
 *
 * A chave AES-256 é derivada de SESSION_SECRET (já provisionado como secret do
 * Replit) via scrypt, para evitar a necessidade de gerenciar um segredo
 * dedicado só para isto. Isso NÃO é uma alternativa a um HSM/cofre de
 * segredos dedicado em produção real — é adequado para este ambiente.
 */
const ALGORITHM = "aes-256-gcm";
const SALT = "dp-sistema:certificado-a1:v1";

function getKey(): Buffer {
  const secret = process.env["SESSION_SECRET"];
  if (!secret) {
    throw new Error(
      "SESSION_SECRET não configurado — necessário para cifrar a senha do certificado A1.",
    );
  }
  return crypto.scryptSync(secret, SALT, 32);
}

export interface EncryptedSecret {
  cifrado: string; // base64
  iv: string; // base64
  tag: string; // base64
}

export function encryptSecret(plaintext: string): EncryptedSecret {
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const cifrado = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return {
    cifrado: cifrado.toString("base64"),
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
  };
}

export function decryptSecret(encrypted: EncryptedSecret): string {
  const key = getKey();
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(encrypted.iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(encrypted.tag, "base64"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(encrypted.cifrado, "base64")),
    decipher.final(),
  ]);
  return plaintext.toString("utf8");
}
