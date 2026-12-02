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

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const config = await systemSettingsService.getPublicVendorApiConfig();
    return NextResponse.json({ data: config });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải cấu hình OpenAPI hãng." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAdminSession(request, ["super_admin"]);
    const body: unknown = await request.json();
    const updated = await systemSettingsService.updateVendorApiConfig(
      body,
      session.fullName,
    );
    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "system_setting.update_vendor_api",
      entityType: "system_setting",
      entityId: "vendor_api_config",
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
            : "Không thể cập nhật cấu hình OpenAPI hãng.",
      },
      { status: 400 },
    );
  }
}
