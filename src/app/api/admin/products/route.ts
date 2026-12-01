import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { ExpiryModeEnum, type ExpiryMode } from "@/features/products/schema";
import { productsService } from "@/features/products/service";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, [
      "super_admin",
      "license_operator",
      "sales_viewer",
    ]);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") ?? undefined;
    const vendorName = searchParams.get("vendorName") ?? undefined;
    const rawExpiry = searchParams.get("expiryMode") ?? "all";
    const rawStatus = searchParams.get("status") ?? "all";

    const parsedExpiry = ExpiryModeEnum.safeParse(rawExpiry);
    const expiryMode: ExpiryMode | "all" = parsedExpiry.success
      ? parsedExpiry.data
      : "all";
    const status =
      rawStatus === "active" || rawStatus === "inactive" ? rawStatus : "all";

    const items = await productsService.listProducts({
      search,
      vendorName,
      expiryMode,
      status,
    });
    return NextResponse.json({ data: items });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh mục phần mềm." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const rawBody: unknown = await request.json();
    const created = await productsService.createProduct(rawBody);
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message = error instanceof Error ? error.message : "Lỗi tạo sản phẩm.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
