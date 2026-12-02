import { NextResponse } from "next/server";
import {
  requirePortalSession,
  UnauthorizedPortalError,
  PortalTenantConflictError,
} from "@/lib/auth/portal-session";
import { selfCheckinService } from "@/features/self-checkin/service";

interface RouteContext {
  params: { id: string };
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const session = await requirePortalSession(request);
    const origin = new URL(request.url).origin;
    const generated = await selfCheckinService.generateSingleLink(
      context.params.id,
      session.customerId,
      origin,
      session.fullName,
    );
    return NextResponse.json({ data: generated }, { status: 201 });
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
        : "Không thể tạo liên kết giao máy.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const session = await requirePortalSession(request);
    const result = await selfCheckinService.revokeLink(
      context.params.id,
      session.customerId,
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
      error instanceof Error
        ? error.message
        : "Không thể thu hồi liên kết giao máy.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
