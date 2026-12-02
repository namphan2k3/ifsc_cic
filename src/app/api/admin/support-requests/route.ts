import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { ForbiddenSupportActionError } from "@/features/support-requests/schema";
import { supportRequestsService } from "@/features/support-requests/service";

export async function GET(request: Request) {
  try {
    const session = await requireAdminSession(request);
    const items = await supportRequestsService.listAdminTickets(session);
    return NextResponse.json({ data: items });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof ForbiddenSupportActionError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh sách yêu cầu hỗ trợ." },
      { status: 500 },
    );
  }
}
