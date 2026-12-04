import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import {
  filterByCustomerScope,
  resolveAdminVisibleCustomerIds,
} from "@/lib/auth/admin-data-scope";
import { EntityTypeEnum, type EntityType } from "@/features/customers/schema";
import { customersService } from "@/features/customers/service";
import { auditLogsService, extractRequestIp } from "@/features/audit-logs/service";

export async function GET(request: Request) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
      "sales_viewer",
    ]);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") ?? undefined;
    const province = searchParams.get("province") ?? undefined;
    const rawEntityType = searchParams.get("entityType") ?? "all";

    const parsedType = EntityTypeEnum.safeParse(rawEntityType);
    const entityType: EntityType | "all" = parsedType.success
      ? parsedType.data
      : "all";

    const [items, visibleIds] = await Promise.all([
      customersService.listCustomers({
        search,
        province,
        entityType,
      }),
      resolveAdminVisibleCustomerIds(session),
    ]);
    return NextResponse.json({
      data: filterByCustomerScope(items, visibleIds, (item) => item.id),
    });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh sách khách hàng." },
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
    const created = await customersService.createCustomer(rawBody);
    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "customer.create",
      entityType: "customer",
      entityId: created.id,
      diffSummary: {
        taxCode: created.taxCode,
        companyName: created.companyName,
        entityType: created.entityType,
      },
      ipAddress: extractRequestIp(request),
    });
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể tạo hồ sơ khách hàng.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
