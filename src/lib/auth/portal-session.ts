import "server-only";
import { loadServerEnv } from "@/lib/env";
import { parseCookieValue, signHmacToken, verifyHmacToken } from "./crypto-session";

export const PORTAL_SESSION_COOKIE = "cic_lms_portal_session";

export interface PortalSessionPayload {
  sub: string;
  customerId: string;
  username: string;
  fullName: string;
  companyName: string;
  taxCode?: string;
  exp: number;
}

export class UnauthorizedPortalError extends Error {
  public readonly statusCode: number;

  constructor(
    message = "Vui lòng đăng nhập để truy cập cổng quản lý bản quyền.",
    statusCode = 401,
  ) {
    super(message);
    this.name = "UnauthorizedPortalError";
    this.statusCode = statusCode;
  }
}

export function createPortalSessionToken(
  contact: Omit<PortalSessionPayload, "exp">,
  ttlSeconds = 60 * 60 * 24 * 7,
): string {
  const env = loadServerEnv();
  const payload: PortalSessionPayload = {
    ...contact,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  return signHmacToken(payload, env.PORTAL_SESSION_SECRET);
}

export async function requirePortalSession(request: Request): Promise<PortalSessionPayload> {
  const env = loadServerEnv();
  const rawToken = parseCookieValue(request.headers.get("cookie"), PORTAL_SESSION_COOKIE);
  const session = verifyHmacToken<PortalSessionPayload>(rawToken, env.PORTAL_SESSION_SECRET);

  if (!session || !session.customerId) {
    throw new UnauthorizedPortalError();
  }

  return session;
}
