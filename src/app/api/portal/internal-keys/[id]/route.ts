import { NextResponse } from "next/server";
import {
  requirePortalSession,
  UnauthorizedPortalError,
  PortalTenantConflictError,
} from "@/lib/auth/portal-session";
import { portalInternalKeysService } from "@/features/portal-internal-keys/service";

interface RouteContext {
  params: { id: string };
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await requirePortalSession(request);
    const body: unknown = await request.json();
    const result = await portalInternalKeysService.updateInternalKey(
      context.params.id,
      session.customerId,
      body,
      session.fullName,
    );
    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof UnauthorizedPortalError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof PortalTenantConflictError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể cập nhật phần mềm tự quản lý.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const session = await requirePortalSession(request);
    await portalInternalKeysService.deleteInternalKey(
      context.params.id,
      session.customerId,
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof UnauthorizedPortalError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof PortalTenantConflictError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể xóa phần mềm tự quản lý.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
