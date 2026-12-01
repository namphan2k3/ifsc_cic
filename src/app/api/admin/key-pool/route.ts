import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { KeyPoolStatusEnum, type KeyPoolStatus } from "@/features/key-pool/schema";
import { keyPoolService } from "@/features/key-pool/service";

export async function GET(request: Request) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
      "sales_viewer",
    ]);

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") ?? undefined;
    const productId = searchParams.get("productId") ?? undefined;
    const version = searchParams.get("version") ?? undefined;
    const rawStatus = searchParams.get("status") ?? "all";

    const parsedStatus = KeyPoolStatusEnum.safeParse(rawStatus);
    const status: KeyPoolStatus | "all" = parsedStatus.success
      ? parsedStatus.data
      : "all";

    const items = await keyPoolService.listKeyPool(
      { search, productId, status, version },
      { maskKeys: session.role === "sales_viewer" },
    );

    return NextResponse.json({ data: items });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh sách Kho dữ liệu Keys." },
      { status: 500 },
    );
  }
}
