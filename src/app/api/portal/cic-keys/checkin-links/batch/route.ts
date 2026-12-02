import { NextResponse } from "next/server";
import {
  requirePortalSession,
  UnauthorizedPortalError,
  PortalTenantConflictError,
} from "@/lib/auth/portal-session";
import { selfCheckinService } from "@/features/self-checkin/service";

export async function POST(request: Request) {
  try {
    const session = await requirePortalSession(request);
    const body: unknown = await request.json();
    const origin = new URL(request.url).origin;
    const result = await selfCheckinService.generateBatchLinks(
      body,
      session.customerId,
      origin,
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
      error instanceof Error
        ? error.message
        : "Không thể tạo liên kết giao máy hàng loạt.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
