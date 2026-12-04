import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { keyPoolService } from "@/features/key-pool/service";
import { auditLogsService, extractRequestIp } from "@/features/audit-logs/service";

export async function POST(request: Request) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
    ]);
    const rawBody: unknown = await request.json();
    const result = await keyPoolService.bulkUpdateKeyPoolItems(rawBody);

    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "key_pool.bulk_update",
      entityType: "license_key",
      entityId: null,
      diffSummary: {
        updatedCount: result.updatedCount,
        sampleKeyCodes: result.items.slice(0, 5).map((r) => r.item.keyCode),
      },
      ipAddress: extractRequestIp(request),
    });

    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error
        ? error.message
        : "Không thể cập nhật hàng loạt bản ghi Kho Key.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
