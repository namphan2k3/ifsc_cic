import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { catalogsService } from "@/features/catalogs/service";
import { CatalogTypeEnum, type CatalogType } from "@/features/catalogs/schema";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, [
      "super_admin",
      "license_operator",
      "sales_viewer",
    ]);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") ?? undefined;
    const rawType = searchParams.get("catalogType") ?? "all";
    const rawStatus = searchParams.get("status") ?? "all";

    const parsedType = CatalogTypeEnum.safeParse(rawType);
    const catalogType: CatalogType | "all" = parsedType.success
      ? parsedType.data
      : "all";
    const status =
      rawStatus === "active" || rawStatus === "inactive" ? rawStatus : "all";

    const items = await catalogsService.listCatalogs({
      catalogType,
      search,
      status,
    });
    return NextResponse.json({ data: items });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh mục thuộc tính." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const body: unknown = await request.json();
    const created = await catalogsService.createCatalogItem(body);
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const message =
      err instanceof Error ? err.message : "Không thể thêm mục danh mục mới.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
