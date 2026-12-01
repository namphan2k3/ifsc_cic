import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { customersService } from "@/features/customers/service";

interface RouteContext {
  params: { id: string };
}

export async function GET(request: Request, context: RouteContext) {
  try {
    await requireAdminSession(request, [
      "super_admin",
      "license_operator",
      "sales_viewer",
    ]);
    const customer = await customersService.getCustomerById(context.params.id);
    if (!customer) {
      return NextResponse.json(
        { error: "Không tìm thấy hồ sơ khách hàng." },
        { status: 404 },
      );
    }
    return NextResponse.json({ data: customer });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải chi tiết khách hàng." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const rawBody: unknown = await request.json();
    const updated = await customersService.updateCustomer(context.params.id, rawBody);
    return NextResponse.json({ data: updated });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể cập nhật hồ sơ khách hàng.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
