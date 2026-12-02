import { NextResponse } from "next/server";
import {
  requirePortalSession,
  UnauthorizedPortalError,
  PortalTenantConflictError,
} from "@/lib/auth/portal-session";
import { supportRequestsService } from "@/features/support-requests/service";

interface RouteContext {
  params: { id: string };
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const session = await requirePortalSession(request);
    const updated = await supportRequestsService.closePortalTicket(
      context.params.id,
      session.customerId,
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
      error instanceof Error ? error.message : "Không thể đóng yêu cầu hỗ trợ.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
