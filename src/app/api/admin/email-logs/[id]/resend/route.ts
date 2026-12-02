import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import {
  EmailLogBadRequestError,
  EmailLogNotFoundError,
} from "@/features/email-logs/schema";
import { emailLogsService } from "@/features/email-logs/service";

interface RouteContext {
  params: { id: string };
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const updated = await emailLogsService.resendLog(params.id);
    return NextResponse.json({ data: updated });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (
      err instanceof EmailLogBadRequestError ||
      err instanceof EmailLogNotFoundError
    ) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Không thể gửi lại email này.",
      },
      { status: 500 },
    );
  }
}
