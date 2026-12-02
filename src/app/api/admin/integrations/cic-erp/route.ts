import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { systemSettingsService } from "@/features/system-settings/service";
import {
  auditLogsService,
  extractRequestIp,
} from "@/features/audit-logs/service";

export async function PATCH(request: Request) {
  try {
    const session = await requireAdminSession(request, ["super_admin"]);
    const body: unknown = await request.json();
    const updated = await systemSettingsService.updateCicErpConfig(
      body,
      session.fullName,
    );

    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "system_setting.update_cic_erp",
      entityType: "system_setting",
      entityId: "cic_erp_config",
      diffSummary:
        typeof body === "object" && body !== null
          ? (body as Record<string, unknown>)
          : {},
      ipAddress: extractRequestIp(request),
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể lưu cấu hình kết nối CIC ERP.",
      },
      { status: 400 },
    );
  }
}
