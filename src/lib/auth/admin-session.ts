import "server-only";
import { loadServerEnv } from "@/lib/env";
import { parseCookieValue, signHmacToken, verifyHmacToken } from "./crypto-session";

export const ADMIN_SESSION_COOKIE = "cic_lms_admin_session";

export type AdminRole = "super_admin" | "license_operator" | "sales_viewer";

export interface AdminSessionPayload {
  sub: string;
  username: string;
  fullName: string;
  role: AdminRole;
  exp: number;
}

export class UnauthorizedAdminError extends Error {
  public readonly statusCode: number;

  constructor(message = "Phiên đăng nhập quản trị không hợp lệ hoặc đã hết hạn.", statusCode = 401) {
    super(message);
    this.name = "UnauthorizedAdminError";
    this.statusCode = statusCode;
  }
}

export function createAdminSessionToken(
  user: Omit<AdminSessionPayload, "exp">,
  ttlSeconds = 60 * 60 * 12,
): string {
  const env = loadServerEnv();
  const payload: AdminSessionPayload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  return signHmacToken(payload, env.ADMIN_SESSION_SECRET);
}

export async function requireAdminSession(
  request: Request,
  allowedRoles?: readonly AdminRole[],
): Promise<AdminSessionPayload> {
  const env = loadServerEnv();
  const rawToken = parseCookieValue(request.headers.get("cookie"), ADMIN_SESSION_COOKIE);
  const session = verifyHmacToken<AdminSessionPayload>(rawToken, env.ADMIN_SESSION_SECRET);

  if (!session) {
    throw new UnauthorizedAdminError();
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(session.role)) {
    throw new UnauthorizedAdminError("Tài khoản không đủ quyền thực hiện thao tác này.", 403);
  }

  return session;
}
