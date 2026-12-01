import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { customersService } from "@/features/customers/service";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const { searchParams } = new URL(request.url);
    const taxCode = searchParams.get("taxCode") ?? "";

    const result = await customersService.lookupTaxCode(taxCode);
    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({
      data: {
        found: false,
        fallback: true,
        taxCode: "",
        latencyMs: 0,
        message: "Không tra cứu được tự động. Vui lòng nhập tay thông tin pháp nhân.",
      },
    });
  }
}
