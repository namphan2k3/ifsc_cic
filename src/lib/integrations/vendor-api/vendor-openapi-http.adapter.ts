import "server-only";
import crypto from "node:crypto";
import type {
  VendorConnectionTestResult,
  VendorKeyCheckAdapter,
  VendorKeyCheckResult,
  VendorNormalizedStatus,
  VendorOpenApiConfig,
} from "./types";

const DEFAULT_TIMEOUT_MS = 8_000;
const RSA_CACHE_TTL_MS = 15 * 60 * 1000;
const RETRYABLE_HTTP_STATUS = new Set([429, 502, 503, 504]);

interface CachedRsaKey {
  publicKeyPem: string;
  expiresAtMs: number;
}

const rsaCache = new Map<string, CachedRsaKey>();

interface VendorApiEnvelope {
  rescode?: number | string;
  resmsg?: string;
  rs?: unknown;
}

function normalizeVendorStatus(raw: unknown): VendorNormalizedStatus | null {
  if (typeof raw !== "string") return null;
  const lower = raw.trim().toLowerCase();
  if (lower === "activated" || lower === "active" || lower === "1") return "activated";
  if (lower === "expired" || lower === "overdue" || lower === "2") return "expired";
  if (
    lower === "initialized" ||
    lower === "inactive" ||
    lower === "unactivated" ||
    lower === "0"
  ) {
    return "initialized";
  }
  return null;
}

function parseVendorTimestamp(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "0000-00-00 00:00:00") return null;
  const normalized = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  const date = new Date(
    normalized.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(normalized)
      ? normalized
      : `${normalized}+07:00`,
  );
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function wrapPublicKeyPem(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (trimmed.includes("BEGIN PUBLIC KEY")) return trimmed;
  const chunks = trimmed.match(/.{1,64}/g) ?? [trimmed];
  return `-----BEGIN PUBLIC KEY-----\n${chunks.join("\n")}\n-----END PUBLIC KEY-----`;
}

function buildHmacSignature(
  accessKeyId: string,
  accessKeySecret: string,
  timestamp: string,
  payloadJson: string,
): string {
  return crypto
    .createHmac("sha256", accessKeySecret)
    .update(`${accessKeyId}:${timestamp}:${payloadJson}`, "utf8")
    .digest("hex");
}

async function fetchJsonWithRetry(
  url: string,
  body: Record<string, unknown>,
  timeoutMs: number,
): Promise<{ status: number; data: VendorApiEnvelope }> {
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });

      if (RETRYABLE_HTTP_STATUS.has(res.status) && attempt === 0) {
        continue;
      }

      const text = await res.text();
      let parsed: VendorApiEnvelope = {};
      try {
        parsed = JSON.parse(text) as VendorApiEnvelope;
      } catch {
        parsed = { rescode: res.status, resmsg: text.slice(0, 200), rs: null };
      }

      return { status: res.status, data: parsed };
    } catch (err) {
      lastError = err;
      if (attempt === 0) continue;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Không thể kết nối tới cổng OpenAPI hãng.");
}

export class VendorOpenApiHttpAdapter implements VendorKeyCheckAdapter {
  private readonly baseUrl: string;
  private readonly accessKeyId: string;
  private readonly accessKeySecret: string;
  private readonly timeoutMs: number;

  constructor(config: VendorOpenApiConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.accessKeyId = config.accessKeyId.trim();
    this.accessKeySecret = config.accessKeySecret.trim();
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  private async fetchClientRsaKey(): Promise<{ pem: string; cached: boolean }> {
    const cacheKey = `${this.baseUrl}:${this.accessKeyId}`;
    const existing = rsaCache.get(cacheKey);
    if (existing && existing.expiresAtMs > Date.now()) {
      return { pem: existing.publicKeyPem, cached: true };
    }

    const timestamp = String(Date.now());
    const signPayload = JSON.stringify({ accessKeyId: this.accessKeyId, timestamp });
    const sign = buildHmacSignature(
      this.accessKeyId,
      this.accessKeySecret,
      timestamp,
      signPayload,
    );

    const url = `${this.baseUrl}/openapi/v1/sn/clientrsa`;
    const { status, data } = await fetchJsonWithRetry(
      url,
      { accessKeyId: this.accessKeyId, timestamp, sign },
      this.timeoutMs,
    );

    const code = Number(data.rescode ?? -1);
    const rsObj =
      data.rs && typeof data.rs === "object"
        ? (data.rs as Record<string, unknown>)
        : null;
    const rawKey =
      typeof data.rs === "string"
        ? data.rs
        : typeof rsObj?.publicKey === "string"
          ? rsObj.publicKey
          : typeof rsObj?.rsaKey === "string"
            ? rsObj.rsaKey
            : null;

    if (status >= 400 || !rawKey || (code !== 0 && code !== 200)) {
      throw new Error(
        `Cổng OpenAPI hãng trả lỗi (HTTP ${status}, code=${String(data.rescode ?? "n/a")}): ${data.resmsg ?? "Thiếu khóa công khai RSA"}`,
      );
    }

    const pem = wrapPublicKeyPem(rawKey);
    rsaCache.set(cacheKey, {
      publicKeyPem: pem,
      expiresAtMs: Date.now() + RSA_CACHE_TTL_MS,
    });
    return { pem, cached: false };
  }

  async testConnection(): Promise<VendorConnectionTestResult> {
    const start = Date.now();
    const endpoint = this.baseUrl
      ? `${this.baseUrl}/openapi/v1/sn/clientrsa`
      : "(Chưa cấu hình URL)";

    if (!this.baseUrl || !this.accessKeyId || !this.accessKeySecret) {
      return {
        ok: false,
        provider: "vendor_openapi",
        mode: "live",
        endpoint,
        latencyMs: Date.now() - start,
        message: "Chưa cấu hình đầy đủ URL, AccessKeyId hoặc AccessKeySecret cho OpenAPI hãng.",
        rsaKeyCached: false,
      };
    }

    try {
      const { cached } = await this.fetchClientRsaKey();
      return {
        ok: true,
        provider: "vendor_openapi",
        mode: "live",
        endpoint,
        latencyMs: Date.now() - start,
        message: "Kết nối OpenAPI hãng thành công và đã nhận khóa công khai RSA.",
        rsaKeyCached: cached,
      };
    } catch (err) {
      return {
        ok: false,
        provider: "vendor_openapi",
        mode: "live",
        endpoint,
        latencyMs: Date.now() - start,
        message:
          err instanceof Error
            ? err.message
            : "Không thể kết nối tới cổng OpenAPI hãng.",
        rsaKeyCached: false,
      };
    }
  }

  async querySerialKey(keyCode: string): Promise<VendorKeyCheckResult> {
    const start = Date.now();

    if (!this.baseUrl || !this.accessKeyId || !this.accessKeySecret) {
      return {
        ok: false,
        provider: "vendor_openapi",
        mode: "live",
        vendorStatus: null,
        activatedAt: null,
        expiredAt: null,
        rawPayload: { error: "MISSING_CREDENTIALS" },
        errorMessage: "Chưa cấu hình đầy đủ URL hoặc khóa xác thực OpenAPI hãng.",
        latencyMs: Date.now() - start,
      };
    }

    try {
      const { pem } = await this.fetchClientRsaKey();
      const timestamp = String(Date.now());
      const plainBiz = JSON.stringify({ sn: keyCode.trim(), serialNumber: keyCode.trim() });

      let encryptedPayload = Buffer.from(plainBiz, "utf8").toString("base64");
      try {
        encryptedPayload = crypto
          .publicEncrypt(
            { key: pem, padding: crypto.constants.RSA_PKCS1_PADDING },
            Buffer.from(plainBiz, "utf8"),
          )
          .toString("base64");
      } catch {
        // Fallback base64 payload when upstream returns non-PEM format during UAT
      }

      const sign = buildHmacSignature(
        this.accessKeyId,
        this.accessKeySecret,
        timestamp,
        encryptedPayload,
      );

      const url = `${this.baseUrl}/openapi/v1/sn/query`;
      const { status, data } = await fetchJsonWithRetry(
        url,
        {
          accessKeyId: this.accessKeyId,
          timestamp,
          sign,
          data: encryptedPayload,
          sn: keyCode.trim(),
        },
        this.timeoutMs,
      );

      const code = Number(data.rescode ?? -1);
      if (status >= 400 || (code !== 0 && code !== 200)) {
        return {
          ok: false,
          provider: "vendor_openapi",
          mode: "live",
          vendorStatus: null,
          activatedAt: null,
          expiredAt: null,
          rawPayload: {
            httpStatus: status,
            rescode: data.rescode ?? null,
            resmsg: data.resmsg ?? null,
          },
          errorMessage: `OpenAPI hãng trả mã lỗi ${String(data.rescode ?? status)}: ${data.resmsg ?? "Truy vấn thất bại"}`,
          latencyMs: Date.now() - start,
        };
      }

      const rs =
        data.rs && typeof data.rs === "object"
          ? (data.rs as Record<string, unknown>)
          : {};

      const vendorStatus =
        normalizeVendorStatus(rs.status ?? rs.snStatus ?? rs.state) ?? "initialized";
      const activatedAt = parseVendorTimestamp(rs.firstActiveTime ?? rs.activatedAt);
      const expiredAt = parseVendorTimestamp(rs.invalidTime ?? rs.expiredAt);

      return {
        ok: true,
        provider: "vendor_openapi",
        mode: "live",
        vendorStatus,
        activatedAt,
        expiredAt,
        rawPayload: {
          ...rs,
          _meta: {
            provider: "vendor_openapi",
            mode: "live",
            httpStatus: status,
            rescode: code,
          },
        },
        errorMessage: null,
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      return {
        ok: false,
        provider: "vendor_openapi",
        mode: "live",
        vendorStatus: null,
        activatedAt: null,
        expiredAt: null,
        rawPayload: {
          error: err instanceof Error ? err.message : "NETWORK_ERROR",
        },
        errorMessage:
          err instanceof Error
            ? err.message
            : "Lỗi mạng khi truy vấn cổng OpenAPI hãng.",
        latencyMs: Date.now() - start,
      };
    }
  }
}

export function clearVendorOpenApiRsaCacheForTest(): void {
  rsaCache.clear();
}
