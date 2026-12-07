import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db, usersTable, type User } from "@workspace/db";

const IS_PROD = process.env.NODE_ENV === "production";
if (IS_PROD && !process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET é obrigatório em produção");
}
const SECRET = process.env.SESSION_SECRET || "dev-secret-change-me";
export const COOKIE_SECURE = IS_PROD;
export const SESSION_COOKIE = "dp_session";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8h

// ── Senha (scrypt) ────────────────────────────────────────────────────
export function hashPassword(senha: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(senha, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(senha: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(senha, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

// ── Sessão (token HMAC assinado em cookie) ────────────────────────────
export function createSessionToken(userId: number): string {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Date.now() + SESSION_TTL_MS })).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): number | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof data.uid !== "number" || Date.now() > data.exp) return null;
    return data.uid;
  } catch {
    return null;
  }
}

// ── TOTP (RFC 6238, SHA-1, 6 dígitos, janela de 30s) ─────────────────
const B32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateTotpSecret(): string {
  const bytes = crypto.randomBytes(20);
  let bits = 0, value = 0, out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += B32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(secret: string): Buffer {
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const c of secret.toUpperCase().replace(/=+$/, "")) {
    const idx = B32_ALPHABET.indexOf(c);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function totpCode(secret: string, timeStep = Math.floor(Date.now() / 30000)): string {
  const key = base32Decode(secret);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(timeStep));
  const hmac = crypto.createHmac("sha1", key).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
  return code;
}

export function verifyTotp(secret: string, code: string): boolean {
  const step = Math.floor(Date.now() / 30000);
  return [step - 1, step, step + 1].some((s) => totpCode(secret, s) === code.trim());
}

// ── Bootstrap do usuário administrador ────────────────────────────────
export async function ensureAdminUser(): Promise<void> {
  const [existing] = await db.select().from(usersTable).where(eq(usersTable.perfil, "admin")).limit(1);
  if (existing) return;
  await db.insert(usersTable).values({
    nome: "Administrador",
    email: "admin@dpmaster.gov.br",
    senhaHash: hashPassword("admin123"),
    perfil: "admin",
  });
}

export async function getUserById(id: number): Promise<User | undefined> {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  return user;
}
