import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { integrationSyncLogsService } from "@/features/integration-sync-logs/service";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin"]);
    const url = new URL(request.url);
    const provider = url.searchParams.get("provider")?.trim() || undefined;
    const limitRaw = Number(url.searchParams.get("limit") ?? "20");
    const limit = Number.isInteger(limitRaw) && limitRaw > 0 && limitRaw <= 100 ? limitRaw : 20;

    const logs = await integrationSyncLogsService.listSyncLogs(provider, limit);
    return NextResponse.json({ data: logs });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải lịch sử đồng bộ hệ thống." },
      { status: 500 },
    );
  }
}
