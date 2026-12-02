import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { SyncAlreadyRunningError } from "@/features/integration-sync-logs/schema";
import { integrationSyncLogsService } from "@/features/integration-sync-logs/service";
import {
  auditLogsService,
  extractRequestIp,
} from "@/features/audit-logs/service";

export async function POST(request: Request) {
  try {
    const session = await requireAdminSession(request, ["super_admin"]);
    const syncLog = await integrationSyncLogsService.triggerAsyncVendorSync(
      session.fullName,
    );
    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "integration_sync.trigger_manual",
      entityType: "integration_sync",
      entityId: syncLog.id,
      diffSummary: {
        provider: syncLog.provider,
        syncMode: syncLog.syncMode,
        status: syncLog.status,
      },
      ipAddress: extractRequestIp(request),
    });
    return NextResponse.json({ data: syncLog }, { status: 202 });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (err instanceof SyncAlreadyRunningError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể khởi chạy tác vụ đồng bộ OpenAPI hãng.",
      },
      { status: 500 },
    );
  }
}
