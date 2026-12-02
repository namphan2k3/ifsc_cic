import { NextResponse } from "next/server";
import {
  requirePortalSession,
  UnauthorizedPortalError,
  PortalTenantConflictError,
} from "@/lib/auth/portal-session";
import { portalInternalKeysService } from "@/features/portal-internal-keys/service";

export async function GET(request: Request) {
  try {
    const session = await requirePortalSession(request);
    const data = await portalInternalKeysService.listInternalKeys(session.customerId);
    return NextResponse.json({ data });
  } catch (error) {
    if (error instanceof UnauthorizedPortalError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh sách phần mềm tự quản lý." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await requirePortalSession(request);
    const body: unknown = await request.json();
    const result = await portalInternalKeysService.createInternalKey(
      session.customerId,
      body,
      session.fullName,
    );
    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedPortalError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof PortalTenantConflictError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể thêm phần mềm tự quản lý.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
