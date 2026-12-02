import { NextResponse } from "next/server";
import {
  requirePortalSession,
  UnauthorizedPortalError,
  PortalTenantConflictError,
} from "@/lib/auth/portal-session";
import { portalCicKeysService } from "@/features/portal-cic-keys/service";

export async function POST(request: Request) {
  try {
    const session = await requirePortalSession(request);
    const body: unknown = await request.json();
    const result = await portalCicKeysService.commitAllocationImport(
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
      error instanceof Error ? error.message : "Không thể cập nhật lô phân bổ máy.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
