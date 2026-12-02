import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { adminDashboardService } from "@/features/admin-dashboard/service";

export async function GET(request: Request) {
  try {
    const session = await requireAdminSession(request);
    const data = await adminDashboardService.getDashboardOverview(session);
    return NextResponse.json({ data });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể tổng hợp dữ liệu Tổng quan Quản trị.",
      },
      { status: 500 },
    );
  }
}
