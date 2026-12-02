import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { ForbiddenSupportActionError } from "@/features/support-requests/schema";
import { supportRequestsService } from "@/features/support-requests/service";

interface RouteContext {
  params: { id: string };
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await requireAdminSession(request);
    const body: unknown = await request.json();
    const updated = await supportRequestsService.handleAdminTicket(
      context.params.id,
      session,
      body,
    );
    return NextResponse.json({ data: updated });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof ForbiddenSupportActionError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể xử lý yêu cầu hỗ trợ.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
