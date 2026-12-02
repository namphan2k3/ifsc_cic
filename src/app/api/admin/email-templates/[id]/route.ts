import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { emailTemplatesService } from "@/features/email-templates/service";
import {
  auditLogsService,
  extractRequestIp,
} from "@/features/audit-logs/service";

interface RouteContext {
  params: { id: string };
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const session = await requireAdminSession(request, ["super_admin"]);
    const body: unknown = await request.json();
    const updated = await emailTemplatesService.updateTemplate(params.id, body);
    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "email_template.update",
      entityType: "email_template",
      entityId: updated.id,
      diffSummary: {
        code: updated.code,
        name: updated.name,
        isActive: updated.isActive,
      },
      ipAddress: extractRequestIp(request),
    });
    return NextResponse.json({ data: updated });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể cập nhật mẫu email.",
      },
      { status: 400 },
    );
  }
}
