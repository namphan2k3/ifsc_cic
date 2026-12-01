import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { CreateProductInputSchema } from "@/features/products/schema";
import { productsService } from "@/features/products/service";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request);
    const items = await productsService.listProducts();
    return NextResponse.json({ data: items });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Không thể tải danh mục phần mềm." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const rawBody: unknown = await request.json();
    const parsed = CreateProductInputSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu sản phẩm không hợp lệ." },
        { status: 400 },
      );
    }

    const created = await productsService.createProduct(parsed.data);
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message = error instanceof Error ? error.message : "Lỗi tạo sản phẩm.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
