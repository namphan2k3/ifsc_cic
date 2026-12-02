import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { createVendorOpenApiAdapter } from "@/lib/integrations/vendor-api";
import { systemSettingsService } from "@/features/system-settings/service";
import {
  auditLogsService,
  extractRequestIp,
} from "@/features/audit-logs/service";

export async function POST(request: Request) {
  try {
    const session = await requireAdminSession(request, ["super_admin"]);
    const runtime = await systemSettingsService.getRuntimeVendorApiAdapterConfig();

    if (!runtime.enabled) {
      return NextResponse.json({
        data: {
          ok: false,
          latencyMs: 0,
          message:
            "Cổng OpenAPI hãng đang TẮT (chế độ độc lập). Vui lòng bật công tắc và lưu cấu hình trước khi kiểm tra kết nối.",
        },
      });
    }

    const adapter = createVendorOpenApiAdapter(runtime.adapterConfig);
    const result = await adapter.testConnection();

    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "system_setting.test_vendor_api",
      entityType: "system_setting",
      entityId: "vendor_api_config",
      diffSummary: {
        mode: runtime.adapterConfig.mode,
        ok: result.ok,
        latencyMs: result.latencyMs,
      },
      ipAddress: extractRequestIp(request),
    });

    return NextResponse.json({ data: result });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể kiểm tra kết nối OpenAPI hãng." },
      { status: 500 },
    );
  }
}
