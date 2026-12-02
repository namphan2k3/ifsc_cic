import "server-only";
import crypto from "node:crypto";
import { loadServerEnv } from "@/lib/env";

const ENCRYPTED_PREFIX = "enc:v1:";
const IV_BYTES = 12;

function deriveAesKey(): Buffer {
  const raw = loadServerEnv().SETTINGS_ENCRYPTION_KEY;
  return crypto.createHash("sha256").update(raw, "utf8").digest();
}

/**
 * Encrypts a sensitive credential using AES-256-GCM (`BR-5.2.3`).
 * Format: `enc:v1:<ivHex>:<authTagHex>:<cipherHex>`.
 */
export function encryptSecret(plain: string): string {
  const trimmed = plain.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith(ENCRYPTED_PREFIX)) return trimmed;

  const key = deriveAesKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${ENCRYPTED_PREFIX}${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypts an AES-256-GCM credential previously stored via `encryptSecret`.
 * Returns `""` on empty string or plaintext fallback if legacy unencrypted value.
 */
export function decryptSecret(stored: string | null | undefined): string {
  if (!stored) return "";
  const trimmed = stored.trim();
  if (!trimmed) return "";
  if (!trimmed.startsWith(ENCRYPTED_PREFIX)) {
    return trimmed;
  }

  const parts = trimmed.slice(ENCRYPTED_PREFIX.length).split(":");
  if (parts.length !== 3) {
    throw new Error("Định dạng bí mật mã hóa AES-256-GCM không hợp lệ.");
  }

  const [ivHex, tagHex, cipherHex] = parts;
  if (!ivHex || !tagHex || !cipherHex) {
    throw new Error("Thiếu thành phần giải mã AES-256-GCM.");
  }

  const key = deriveAesKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivHex, "hex"),
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Masks a sensitive secret for API/UI display (`••••1234`) so raw keys never leak.
 */
export function maskSecret(plainOrEncrypted: string | null | undefined): string {
  if (!plainOrEncrypted) return "";
  let plain = "";
  try {
    plain = decryptSecret(plainOrEncrypted);
  } catch {
    return "••••••••";
  }
  if (!plain) return "";
  if (plain.length <= 4) return "••••";
  return `••••${plain.slice(-4)}`;
}

/**
 * Detects masked UI placeholders (`••••1234`) or empty input so updates preserve
 * the existing encrypted credential (`BR-5.2.3`).
 */
export function isMaskedSecretPlaceholder(value: string | null | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return trimmed.includes("••••") || /^\*{4,}/.test(trimmed);
}

/**
 * Constant-time Bearer token verification for internal Cron endpoints (`Chốt chặn 10`).
 */
export function verifyCronBearerToken(request: Request): boolean {
  const expected = loadServerEnv().CRON_SECRET;
  if (!expected) return false;

  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return false;
  const provided = header.slice("Bearer ".length).trim();
  if (!provided) return false;

  const expectedHash = crypto.createHash("sha256").update(expected, "utf8").digest();
  const providedHash = crypto.createHash("sha256").update(provided, "utf8").digest();
  return crypto.timingSafeEqual(expectedHash, providedHash);
}
