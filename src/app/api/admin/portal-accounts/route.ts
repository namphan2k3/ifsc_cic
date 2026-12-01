import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { customerContactsService } from "@/features/customer-contacts/service";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, [
      "super_admin",
      "license_operator",
      "sales_viewer",
    ]);
    const items = await customerContactsService.listPortalAccounts();
    return NextResponse.json({ data: items });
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
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const rawBody: unknown = await request.json();
    const created = await customerContactsService.createPortalAccount(rawBody);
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
