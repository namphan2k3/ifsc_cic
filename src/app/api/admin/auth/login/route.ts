import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
} from "@/lib/auth/admin-session";
import {
  AuthRateLimitError,
  assertAuthRateLimitAllowed,
  clearAuthAttempts,
  extractAuthClientIp,
  recordAuthAttempt,
} from "@/lib/auth/login-rate-limit";
import { buildCookieOptions } from "@/lib/auth/server-session";
import { adminUsersService } from "@/features/admin-users/service";
import { auditLogsService } from "@/features/audit-logs/service";

const ADMIN_SESSION_TTL = 60 * 60 * 12;

export async function POST(request: Request) {
  const clientIp = extractAuthClientIp(request);
  let identifierHint: string | null = null;

  try {
    const body: unknown = await request.json();
    if (
      body &&
      typeof body === "object" &&
      "identifier" in body &&
      typeof (body as { identifier?: unknown }).identifier === "string"
    ) {
      identifierHint = (body as { identifier: string }).identifier;
    }

    assertAuthRateLimitAllowed({
      scope: "admin_login",
      ip: clientIp,
      identifier: identifierHint,
    });

    const user = await adminUsersService.authenticateAdmin(body);
    clearAuthAttempts({
      scope: "admin_login",
      ip: clientIp,
      identifier: identifierHint,
    });

    const token = createAdminSessionToken(
      {
        sub: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
      },
      ADMIN_SESSION_TTL,
    );

    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: user.id,
      actorName: user.fullName,
      action: "auth.login",
      entityType: "auth",
      entityId: user.id,
      diffSummary: {
        username: user.username,
        role: user.role,
      },
      ipAddress: clientIp === "unknown" ? null : clientIp,
    });

    const response = NextResponse.json({ data: user });
    response.cookies.set(
      ADMIN_SESSION_COOKIE,
      token,
      buildCookieOptions(ADMIN_SESSION_TTL),
    );
    return response;
  } catch (err) {
    if (err instanceof AuthRateLimitError) {
      return NextResponse.json(
        { error: err.message },
        {
          status: 429,
          headers: { "Retry-After": String(err.retryAfterSeconds) },
        },
      );
    }

    recordAuthAttempt({
      scope: "admin_login",
      ip: clientIp,
      identifier: identifierHint,
    });
    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: null,
      actorName: identifierHint?.trim() || null,
      action: "auth.login_failed",
      entityType: "auth",
      entityId: null,
      diffSummary: {
        identifier: identifierHint?.trim() ?? null,
      },
      ipAddress: clientIp === "unknown" ? null : clientIp,
    });

    const message = err instanceof Error ? err.message : "Đăng nhập thất bại.";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
