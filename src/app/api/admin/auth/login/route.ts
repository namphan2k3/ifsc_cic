import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
} from "@/lib/auth/admin-session";
import { buildCookieOptions } from "@/lib/auth/server-session";
import { adminUsersService } from "@/features/admin-users/service";
import {
  auditLogsService,
  extractRequestIp,
} from "@/features/audit-logs/service";

const ADMIN_SESSION_TTL = 60 * 60 * 12;

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const user = await adminUsersService.authenticateAdmin(body);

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
      ipAddress: extractRequestIp(request),
    });

    const response = NextResponse.json({ data: user });
    response.cookies.set(
      ADMIN_SESSION_COOKIE,
      token,
      buildCookieOptions(ADMIN_SESSION_TTL),
    );
    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Đăng nhập thất bại.";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
