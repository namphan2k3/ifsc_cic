import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { systemSettingsService } from "@/features/system-settings/service";
import { integrationSyncLogsService } from "@/features/integration-sync-logs/service";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin"]);
    const [smtp, vendorApi, cicErp, syncLogs] = await Promise.all([
      systemSettingsService.getPublicSmtpConfig(),
      systemSettingsService.getPublicVendorApiConfig(),
      systemSettingsService.getPublicCicErpConfig(),
      integrationSyncLogsService.listSyncLogs(undefined, 20),
    ]);
    return NextResponse.json({
      data: { smtp, vendorApi, cicErp, syncLogs },
    });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải cấu hình kết nối & tích hợp." },
      { status: 500 },
    );
  }
}
