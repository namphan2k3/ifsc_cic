import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { licenseKeysService } from "@/features/license-keys/service";
import { auditLogsService, extractRequestIp } from "@/features/audit-logs/service";

export async function PATCH(
  request: Request,
  context: { params: { id: string } },
) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
    ]);
    const rawBody: unknown = await request.json();
    const updated = await licenseKeysService.updateCustomerKey(
      context.params.id,
      rawBody,
      session.fullName,
    );
    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "license_key.update",
      entityType: "license_key",
      entityId: updated.key.id,
      diffSummary: {
        customerId: updated.key.customerId,
        vendorStatus: updated.key.vendorStatus,
        usageStatus: updated.key.usageStatus,
        expiredAt: updated.key.expiredAt,
      },
      ipAddress: extractRequestIp(request),
    });
    return NextResponse.json({ data: updated });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể cập nhật bản ghi Key.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
