import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { emailLogsService } from "@/features/email-logs/service";

export async function POST(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const summary = await emailLogsService.retryAllFailed();
    return NextResponse.json({ data: summary });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể gửi lại danh sách email lỗi.",
      },
      { status: 500 },
    );
  }
}
