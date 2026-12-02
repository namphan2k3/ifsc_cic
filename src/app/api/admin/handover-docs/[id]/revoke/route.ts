import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { handoverDocumentsService } from "@/features/handover-documents/service";
import {
  auditLogsService,
  extractRequestIp,
} from "@/features/audit-logs/service";

export async function POST(
  request: Request,
  context: { params: { id: string } },
) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
    ]);
    const rawBody: unknown = await request.json();
    const updated = await handoverDocumentsService.revokeDocument(
      context.params.id,
      rawBody,
    );
    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "handover_document.revoke",
      entityType: "handover_document",
      entityId: updated.doc.id,
      diffSummary: {
        docNumber: updated.doc.docNumber,
        revokedReason: updated.doc.revokedReason,
      },
      ipAddress: extractRequestIp(request),
    });
    return NextResponse.json({ data: updated });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể thu hồi văn bản.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
