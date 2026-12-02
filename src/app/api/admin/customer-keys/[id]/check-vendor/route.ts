import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { keyCheckLogsService } from "@/features/key-check-logs/service";
import {
  VendorCheckBadRequestError,
  VendorCheckNotFoundError,
} from "@/features/key-check-logs/schema";

interface RouteContext {
  params: { id: string };
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
    ]);
    const result = await keyCheckLogsService.checkSingleCustomerKey(
      params.id,
      session.fullName,
    );
    return NextResponse.json({ data: result });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (
      err instanceof VendorCheckBadRequestError ||
      err instanceof VendorCheckNotFoundError
    ) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể kiểm tra trạng thái Key qua OpenAPI hãng.",
      },
      { status: 500 },
    );
  }
}
