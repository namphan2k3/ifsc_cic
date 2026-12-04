import { NextResponse } from "next/server";
import { verifyCronBearerToken } from "@/lib/crypto-settings";
import { SyncAlreadyRunningError } from "@/features/integration-sync-logs/schema";
import { emailDigestEngine } from "@/features/email-logs/digest-engine";

/**
 * Scheduled Daily Email Alert Digest Cron (`07:30 Asia/Ho_Chi_Minh`, `Mốc 5.3`).
 * - Strictly authenticated via `Authorization: Bearer <CRON_SECRET>` (`timingSafeEqual`).
 * - Blocked with 404 JSON on `PORTAL_HOSTNAME` (`qlkh.cic.com.vn`) by `src/middleware.ts`.
 * - Supports both `GET` (Vercel Cron native invocation) and `POST` (external scheduler/manual trigger).
 */
async function handleSendAlertEmails(request: Request) {
  if (!verifyCronBearerToken(request)) {
    return NextResponse.json(
      { error: "Unauthorized: Invalid or missing Cron Bearer token." },
      { status: 401 },
    );
  }

  try {
    const result = await emailDigestEngine.executeDigestSend({
      syncMode: "scheduled",
      triggeredBy: "Cron định kỳ (send-alert-emails)",
    });
    return NextResponse.json({ data: result });
  } catch (err) {
    if (err instanceof SyncAlreadyRunningError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Lỗi không xác định khi chạy Cron gửi Email nhắc hạn.",
      },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return handleSendAlertEmails(request);
}

export async function POST(request: Request) {
  return handleSendAlertEmails(request);
}
