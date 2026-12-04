import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { adminUsersService } from "@/features/admin-users/service";
import { auditLogsService, extractRequestIp } from "@/features/audit-logs/service";

export async function PATCH(
  request: Request,
  context: { params: { id: string } },
) {
  try {
    const session = await requireAdminSession(request, ["super_admin"]);
    const body: unknown = await request.json();
    const updated = await adminUsersService.updateUser(
      context.params.id,
      body,
      session.sub,
    );
    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "admin_user.update",
      entityType: "admin_user",
      entityId: updated.id,
      diffSummary: {
        email: updated.email,
        role: updated.role,
        isActive: updated.isActive,
        unitCode: updated.unitCode,
      },
      ipAddress: extractRequestIp(request),
    });
    return NextResponse.json({ data: updated });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const message = err instanceof Error ? err.message : "Cập nhật nhân sự thất bại.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
