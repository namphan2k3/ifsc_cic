import "server-only";
import { loadServerEnv } from "@/lib/env";
import { getAdminUserRepository } from "@/lib/repo-factory";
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

/**
 * Verifies the Admin HMAC cookie AND performs live DB revocation + role check
 * against `cic_license.admin_users` so locked or demoted staff are blocked immediately.
 */
export async function requireAdminSession(
  request: Request,
  allowedRoles?: readonly AdminRole[],
): Promise<AdminSessionPayload> {
  const env = loadServerEnv();
  const rawToken = parseCookieValue(request.headers.get("cookie"), ADMIN_SESSION_COOKIE);
  const session = verifyHmacToken<AdminSessionPayload>(rawToken, env.ADMIN_SESSION_SECRET);

  if (!session || !session.sub) {
    throw new UnauthorizedAdminError();
  }

  const liveUser = await getAdminUserRepository().findById(session.sub);
  if (!liveUser || !liveUser.isActive) {
    throw new UnauthorizedAdminError(
      "Tài khoản quản trị đã bị khóa hoặc không còn hiệu lực truy cập.",
      401,
    );
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(liveUser.role)) {
    throw new UnauthorizedAdminError("Tài khoản không đủ quyền thực hiện thao tác này.", 403);
  }

  return {
    ...session,
    username: liveUser.username,
    fullName: liveUser.fullName,
    role: liveUser.role,
  };
}
