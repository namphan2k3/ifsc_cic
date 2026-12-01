import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { EntityTypeEnum, type EntityType } from "@/features/customers/schema";
import { customersService } from "@/features/customers/service";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, [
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

    const items = await customersService.listCustomers({
      search,
      province,
      entityType,
    });
    return NextResponse.json({ data: items });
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
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const rawBody: unknown = await request.json();
    const created = await customersService.createCustomer(rawBody);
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
