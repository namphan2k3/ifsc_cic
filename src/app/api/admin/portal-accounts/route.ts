import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import {
  filterByCustomerScope,
  resolveAdminVisibleCustomerIds,
} from "@/lib/auth/admin-data-scope";
import { customerContactsService } from "@/features/customer-contacts/service";
import { auditLogsService, extractRequestIp } from "@/features/audit-logs/service";

export async function GET(request: Request) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
      "sales_viewer",
    ]);
    const [items, visibleIds] = await Promise.all([
      customerContactsService.listPortalAccounts(),
      resolveAdminVisibleCustomerIds(session),
    ]);
    return NextResponse.json({
      data: filterByCustomerScope(items, visibleIds, (row) => row.contact.customerId),
    });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh sách tài khoản Cổng Khách hàng." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
    ]);
    const rawBody: unknown = await request.json();
    const created = await customerContactsService.createPortalAccount(rawBody);
    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "portal_account.create",
      entityType: "customer_contact",
      entityId: created.contact.id,
      diffSummary: {
        customerId: created.contact.customerId,
        email: created.contact.email,
        canLogin: created.contact.canLogin,
      },
      ipAddress: extractRequestIp(request),
    });
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể cấp tài khoản Portal mới.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
