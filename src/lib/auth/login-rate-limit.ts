import { extractClientIp } from "@/lib/rate-limit";

export { extractClientIp as extractAuthClientIp };

export interface AuthRateLimitOptions {
  scope:
    | "admin_login"
    | "portal_login"
    | "portal_otp_request"
    | "portal_forgot_password";
  ip: string;
  identifier?: string | null;
  maxIdentifierAttempts?: number;
  maxIpAttempts?: number;
  windowMs?: number;
  blockMs?: number;
}

interface RateBucket {
  count: number;
  windowStartMs: number;
  blockedUntilMs: number;
}

const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_BLOCK_MS = 15 * 60 * 1000;
const DEFAULT_MAX_IDENTIFIER_ATTEMPTS = 5;
const DEFAULT_MAX_IP_ATTEMPTS = 15;

const globalRateStore = globalThis as typeof globalThis & {
  __cicAuthRateBuckets?: Map<string, RateBucket>;
};

function getBuckets(): Map<string, RateBucket> {
  if (!globalRateStore.__cicAuthRateBuckets) {
    globalRateStore.__cicAuthRateBuckets = new Map<string, RateBucket>();
  }
  return globalRateStore.__cicAuthRateBuckets;
}

export class AuthRateLimitError extends Error {
  public readonly statusCode = 429;
  public readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number, message?: string) {
    const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
    super(
      message ??
        `Bạn đã thao tác quá nhiều lần. Vui lòng thử lại sau khoảng ${minutes} phút.`,
    );
    this.name = "AuthRateLimitError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function buildKeys(opts: AuthRateLimitOptions): {
  ipKey: string;
  idKey: string | null;
} {
  const safeIp = opts.ip.trim().toLowerCase() || "unknown";
  const ipKey = `ip:${opts.scope}:${safeIp}`;
  const cleanId = opts.identifier?.trim().toLowerCase();
  const idKey = cleanId ? `id:${opts.scope}:${safeIp}:${cleanId}` : null;
  return { ipKey, idKey };
}

function pruneExpiredBucket(bucket: RateBucket, nowMs: number, windowMs: number): RateBucket {
  if (bucket.blockedUntilMs > nowMs) {
    return bucket;
  }
  if (nowMs - bucket.windowStartMs > windowMs) {
    return { count: 0, windowStartMs: nowMs, blockedUntilMs: 0 };
  }
  return bucket;
}

function incrementBucket(
  store: Map<string, RateBucket>,
  key: string,
  limit: number,
  windowMs: number,
  blockMs: number,
  nowMs: number,
): void {
  const existing = store.get(key);
  const current = existing
    ? pruneExpiredBucket(existing, nowMs, windowMs)
    : { count: 0, windowStartMs: nowMs, blockedUntilMs: 0 };

  if (current.blockedUntilMs > nowMs) {
    store.set(key, current);
    return;
  }

  const nextCount = current.count + 1;
  const blockedUntilMs = nextCount >= limit ? nowMs + blockMs : 0;
  store.set(key, {
    count: nextCount,
    windowStartMs: current.windowStartMs,
    blockedUntilMs,
  });
}

/**
 * Verifies whether the IP or `(IP, identifier)` pair is currently locked out.
 * Throws `AuthRateLimitError` (`429`) with `retryAfterSeconds` if blocked.
 */
export function assertAuthRateLimitAllowed(
  opts: AuthRateLimitOptions,
  nowMs = Date.now(),
): void {
  const store = getBuckets();
  const windowMs = opts.windowMs ?? DEFAULT_WINDOW_MS;
  const { ipKey, idKey } = buildKeys(opts);

  for (const key of [idKey, ipKey]) {
    if (!key) continue;
    const raw = store.get(key);
    if (!raw) continue;
    const current = pruneExpiredBucket(raw, nowMs, windowMs);
    if (current.count === 0 && current.blockedUntilMs === 0) {
      store.delete(key);
      continue;
    }
    if (current.blockedUntilMs > nowMs) {
      const waitSec = Math.max(1, Math.ceil((current.blockedUntilMs - nowMs) / 1000));
      throw new AuthRateLimitError(waitSec);
    }
  }
}

/**
 * Records one failed attempt (or sensitive request like OTP/reset-password)
 * and enforces lockout once threshold is reached.
 */
export function recordAuthAttempt(
  opts: AuthRateLimitOptions,
  nowMs = Date.now(),
): void {
  const store = getBuckets();
  const windowMs = opts.windowMs ?? DEFAULT_WINDOW_MS;
  const blockMs = opts.blockMs ?? DEFAULT_BLOCK_MS;
  const maxId = opts.maxIdentifierAttempts ?? DEFAULT_MAX_IDENTIFIER_ATTEMPTS;
  const maxIp = opts.maxIpAttempts ?? DEFAULT_MAX_IP_ATTEMPTS;
  const { ipKey, idKey } = buildKeys(opts);

  // Prevent unbounded growth on long-running Node processes
  if (store.size > 5000) {
    for (const [k, b] of Array.from(store.entries())) {
      if (b.blockedUntilMs <= nowMs && nowMs - b.windowStartMs > windowMs) {
        store.delete(k);
      }
    }
  }

  incrementBucket(store, ipKey, maxIp, windowMs, blockMs, nowMs);
  if (idKey) {
    incrementBucket(store, idKey, maxId, windowMs, blockMs, nowMs);
  }
}

/**
 * Clears failure counter for `(scope, ip, identifier)` after successful login.
 */
export function clearAuthAttempts(opts: AuthRateLimitOptions): void {
  const store = getBuckets();
  const { idKey } = buildKeys(opts);
  if (idKey) {
    store.delete(idKey);
  }
}

export function resetAuthRateLimitForTest(): void {
  getBuckets().clear();
}
