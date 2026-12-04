import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { customerContactsService } from "@/features/customer-contacts/service";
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
    const updated = await customerContactsService.updatePortalAccount(
      context.params.id,
      rawBody,
    );
    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "portal_account.update",
      entityType: "customer_contact",
      entityId: updated.contact.id,
      diffSummary: {
        customerId: updated.contact.customerId,
        email: updated.contact.email,
        canLogin: updated.contact.canLogin,
        isActive: updated.contact.isActive,
      },
      ipAddress: extractRequestIp(request),
    });
    return NextResponse.json({ data: updated });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể cập nhật tài khoản Portal.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
    ]);
    const origin = new URL(request.url).origin;
    const result = await customerContactsService.sendActivationLink(
      context.params.id,
      origin,
    );
    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "portal_account.send_activation",
      entityType: "customer_contact",
      entityId: context.params.id,
      diffSummary: {
        message: result.message,
      },
      ipAddress: extractRequestIp(request),
    });
    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể gửi liên kết kích hoạt.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
