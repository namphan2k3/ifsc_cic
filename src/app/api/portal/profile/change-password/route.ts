import { NextResponse } from "next/server";
import {
  requirePortalSession,
  UnauthorizedPortalError,
  PortalTenantConflictError,
} from "@/lib/auth/portal-session";
import { portalWorkspaceService } from "@/features/portal-workspace/service";

export async function POST(request: Request) {
  try {
    const session = await requirePortalSession(request);
    const body: unknown = await request.json();
    const result = await portalWorkspaceService.changeOwnPassword(
      session.sub,
      session.customerId,
      body,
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
      error instanceof Error ? error.message : "Không thể đổi mật khẩu.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
