import "server-only";
import crypto from "node:crypto";

const SCRYPT_KEYLEN = 64;
const SCRYPT_PREFIX = "scrypt";

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export async function hashPassword(plainPassword: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const derived = await scryptAsync(plainPassword, salt);
  return `${SCRYPT_PREFIX}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export function hashPasswordDeterministicForSeed(
  plainPassword: string,
  fixedSaltHex: string,
): string {
  const salt = Buffer.from(fixedSaltHex, "hex");
  const derived = crypto.scryptSync(plainPassword, salt, SCRYPT_KEYLEN);
  return `${SCRYPT_PREFIX}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export async function verifyPassword(
  plainPassword: string,
  storedHash: string | null | undefined,
): Promise<boolean> {
  if (!storedHash) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== SCRYPT_PREFIX) return false;

  const [, saltHex, expectedKeyHex] = parts;
  if (!saltHex || !expectedKeyHex) return false;

  try {
    const salt = Buffer.from(saltHex, "hex");
    const expectedBuffer = Buffer.from(expectedKeyHex, "hex");
    const actualBuffer = await scryptAsync(plainPassword, salt);

    if (expectedBuffer.length !== actualBuffer.length) return false;
    return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
  } catch {
    return false;
  }
}

export function sha256Hex(raw: string): string {
  return crypto.createHash("sha256").update(raw, "utf-8").digest("hex");
}

export function timingSafeMatchHex(hashA: string, hashB: string): boolean {
  const bufA = Buffer.from(hashA, "utf-8");
  const bufB = Buffer.from(hashB, "utf-8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function generateOpaqueToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString("base64url");
}
