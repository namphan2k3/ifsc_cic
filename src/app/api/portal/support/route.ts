import { NextResponse } from "next/server";
import {
  requirePortalSession,
  UnauthorizedPortalError,
  PortalTenantConflictError,
} from "@/lib/auth/portal-session";
import { DuplicateActiveTicketError } from "@/features/support-requests/schema";
import { supportRequestsService } from "@/features/support-requests/service";

export async function GET(request: Request) {
  try {
    const session = await requirePortalSession(request);
    const [tickets, selectableKeys] = await Promise.all([
      supportRequestsService.listPortalTickets(session.customerId),
      supportRequestsService.listPortalSelectableKeys(session.customerId),
    ]);
    return NextResponse.json({ data: { tickets, selectableKeys } });
  } catch (error) {
    if (error instanceof UnauthorizedPortalError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh sách yêu cầu hỗ trợ." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await requirePortalSession(request);
    const body: unknown = await request.json();
    const created = await supportRequestsService.createPortalTicket(
      session.customerId,
      session.sub,
      body,
    );
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedPortalError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof PortalTenantConflictError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof DuplicateActiveTicketError) {
      return NextResponse.json(
        {
          code: "DUPLICATE_ACTIVE_TICKET",
          error: error.message,
          existingTicketId: error.existingTicketId,
          existingTicketCode: error.existingTicketCode,
        },
        { status: 409 },
      );
    }
    const message =
      error instanceof Error ? error.message : "Không thể gửi yêu cầu hỗ trợ.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
