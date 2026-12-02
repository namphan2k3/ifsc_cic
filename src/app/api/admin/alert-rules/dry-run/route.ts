import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { emailDigestEngine } from "@/features/email-logs/digest-engine";

export async function POST(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin"]);
    const preview = await emailDigestEngine.runDryRun();
    return NextResponse.json({ data: preview });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể chạy thử quét nhắc hạn hôm nay.",
      },
      { status: 500 },
    );
  }
}
