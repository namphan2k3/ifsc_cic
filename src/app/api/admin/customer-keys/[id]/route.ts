import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { licenseKeysService } from "@/features/license-keys/service";

export async function PATCH(
  request: Request,
  context: { params: { id: string } },
) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
    ]);
    const rawBody: unknown = await request.json();
    const updated = await licenseKeysService.updateCustomerKey(
      context.params.id,
      rawBody,
      session.fullName,
    );
    return NextResponse.json({ data: updated });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể cập nhật bản ghi Key.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
