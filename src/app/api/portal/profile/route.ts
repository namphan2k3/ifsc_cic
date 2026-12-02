import { NextResponse } from "next/server";
import {
  requirePortalSession,
  UnauthorizedPortalError,
  PortalTenantConflictError,
} from "@/lib/auth/portal-session";
import { portalWorkspaceService } from "@/features/portal-workspace/service";

export async function PATCH(request: Request) {
  try {
    const session = await requirePortalSession(request);
    const body: unknown = await request.json();
    const updated = await portalWorkspaceService.updateOwnProfile(
      session.sub,
      session.customerId,
      body,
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
      error instanceof Error ? error.message : "Không thể cập nhật hồ sơ cá nhân.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
