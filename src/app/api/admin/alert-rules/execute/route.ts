import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { SyncAlreadyRunningError } from "@/features/integration-sync-logs/schema";
import { emailDigestEngine } from "@/features/email-logs/digest-engine";

export async function POST(request: Request) {
  try {
    const session = await requireAdminSession(request, ["super_admin"]);
    const result = await emailDigestEngine.executeDigestSend({
      syncMode: "manual",
      triggeredBy: session.fullName,
    });
    return NextResponse.json({ data: result });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (err instanceof SyncAlreadyRunningError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể kích hoạt gửi lô email nhắc hạn.",
      },
      { status: 500 },
    );
  }
}
