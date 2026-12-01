import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { catalogsService } from "@/features/catalogs/service";

interface RouteContext {
  params: { id: string };
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const body: unknown = await request.json();
    const updated = await catalogsService.updateCatalogItem(context.params.id, body);
    return NextResponse.json({ data: updated });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const message =
      err instanceof Error ? err.message : "Không thể cập nhật mục danh mục.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
