import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { contractsService } from "@/features/contracts/service";
import { auditLogsService, extractRequestIp } from "@/features/audit-logs/service";

interface RouteContext {
  params: { id: string };
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
    ]);
    const rawBody: unknown = await request.json();
    const updated = await contractsService.updateContract(context.params.id, rawBody);
    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "contract.update",
      entityType: "contract",
      entityId: updated.contract.id,
      diffSummary: {
        contractCode: updated.contract.contractCode,
        contractStatus: updated.contract.contractStatus,
      },
      ipAddress: extractRequestIp(request),
    });
    return NextResponse.json({ data: updated });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể cập nhật hợp đồng.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
