import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { customerContactsService } from "@/features/customer-contacts/service";

interface RouteContext {
  params: { id: string };
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const rawBody: unknown = await request.json();
    const updated = await customerContactsService.updatePortalAccount(
      context.params.id,
      rawBody,
    );
    return NextResponse.json({ data: updated });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể cập nhật tài khoản Portal.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const result = await customerContactsService.sendActivationLink(context.params.id);
    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể gửi liên kết kích hoạt.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
