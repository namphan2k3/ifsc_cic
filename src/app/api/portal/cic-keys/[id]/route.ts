import { NextResponse } from "next/server";
import {
  requirePortalSession,
  UnauthorizedPortalError,
  PortalTenantConflictError,
} from "@/lib/auth/portal-session";
import { portalCicKeysService } from "@/features/portal-cic-keys/service";

interface RouteContext {
  params: { id: string };
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await requirePortalSession(request);
    const body: unknown = await request.json();
    const updated = await portalCicKeysService.updateAllocation(
      context.params.id,
      session.customerId,
      body,
      session.fullName,
    );
    return NextResponse.json({ data: updated });
  } catch (error) {
    if (error instanceof UnauthorizedPortalError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof PortalTenantConflictError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể cập nhật phân bổ máy.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
