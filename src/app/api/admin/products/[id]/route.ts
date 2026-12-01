import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { productsService } from "@/features/products/service";

interface RouteContext {
  params: { id: string };
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const rawBody: unknown = await request.json();
    const updated = await productsService.updateProduct(context.params.id, rawBody);
    return NextResponse.json({ data: updated });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể cập nhật sản phẩm.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
