import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { AuditActorTypeEnum } from "@/features/audit-logs/schema";
import { auditLogsService } from "@/features/audit-logs/service";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin"]);
    const url = new URL(request.url);
    const actorParam = url.searchParams.get("actorType") ?? "all";
    const actorParsed = AuditActorTypeEnum.safeParse(actorParam);

    const logs = await auditLogsService.listAuditLogs({
      actorType: actorParsed.success ? actorParsed.data : "all",
      action: url.searchParams.get("action") ?? undefined,
      entityType: url.searchParams.get("entityType") ?? undefined,
      dateFrom: url.searchParams.get("dateFrom") ?? undefined,
      dateTo: url.searchParams.get("dateTo") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
      limit: 300,
    });

    return NextResponse.json({ data: logs });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải nhật ký kiểm toán Audit Logs." },
      { status: 500 },
    );
  }
}
