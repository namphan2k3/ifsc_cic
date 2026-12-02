import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { integrationSyncLogsService } from "@/features/integration-sync-logs/service";

interface RouteContext {
  params: { id: string };
}

export async function GET(request: Request, { params }: RouteContext) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const syncLog = await integrationSyncLogsService.getSyncLogById(params.id);
    if (!syncLog) {
      return NextResponse.json(
        { error: "Không tìm thấy phiên đồng bộ tương ứng." },
        { status: 404 },
      );
    }
    return NextResponse.json({ data: syncLog });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể kiểm tra trạng thái phiên đồng bộ." },
      { status: 500 },
    );
  }
}
