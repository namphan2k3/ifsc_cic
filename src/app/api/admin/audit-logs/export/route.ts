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

    const csv = await auditLogsService.exportAuditLogsCsv({
      actorType: actorParsed.success ? actorParsed.data : "all",
      action: url.searchParams.get("action") ?? undefined,
      entityType: url.searchParams.get("entityType") ?? undefined,
      dateFrom: url.searchParams.get("dateFrom") ?? undefined,
      dateTo: url.searchParams.get("dateTo") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
      limit: 1000,
    });

    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="cic-audit-logs-${today}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể xuất file CSV nhật ký Audit." },
      { status: 500 },
    );
  }
}
