import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { quickHandoverService } from "@/features/quick-handover/service";
import { auditLogsService, extractRequestIp } from "@/features/audit-logs/service";

export async function POST(request: Request) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
    ]);
    const body: unknown = await request.json();
    const result = await quickHandoverService.execute(body, session.fullName);
    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "quick_handover.execute",
      entityType: "license_key",
      entityId: result.issuedKeys[0]?.key.id ?? result.customer.id,
      diffSummary: {
        customerId: result.customer.id,
        companyName: result.customer.companyName,
        contractCode: result.contract.contract.contractCode,
        issuedKeyCount: result.issuedKeys.length,
        handoverDocNumber: result.handoverDoc?.doc.docNumber ?? null,
        portalAction: result.portalAction,
      },
      ipAddress: extractRequestIp(request),
    });
    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }
    const message =
      error instanceof Error
        ? error.message
        : "Không thể thực hiện bàn giao Key nhanh.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
