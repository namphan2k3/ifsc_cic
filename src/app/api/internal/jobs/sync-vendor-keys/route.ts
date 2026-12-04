import { NextResponse } from "next/server";
import { verifyCronBearerToken } from "@/lib/crypto-settings";
import { SyncAlreadyRunningError } from "@/features/integration-sync-logs/schema";
import { integrationSyncLogsService } from "@/features/integration-sync-logs/service";

/**
 * Internal scheduled worker endpoint (`Mốc 5.2`, `Chốt chặn 10`).
 * - Strictly authenticated via `Authorization: Bearer <CRON_SECRET>` (`timingSafeEqual`).
 * - Blocked with 404 JSON on `PORTAL_HOSTNAME` (`qlkh.cic.com.vn`) by `src/middleware.ts`.
 * - Supports both `GET` (Vercel Cron native invocation) and `POST` (external scheduler/manual trigger).
 */
async function handleVendorSync(request: Request) {
  if (!verifyCronBearerToken(request)) {
    return NextResponse.json(
      { error: "Unauthorized: Invalid or missing Cron Bearer token." },
      { status: 401 },
    );
  }

  try {
    const syncLog = await integrationSyncLogsService.runVendorSyncSync({
      syncMode: "scheduled",
      triggeredBy: "Cron định kỳ (sync-vendor-keys)",
    });
    return NextResponse.json({ data: syncLog });
  } catch (err) {
    if (err instanceof SyncAlreadyRunningError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Lỗi không xác định khi chạy Cron đồng bộ hãng.",
      },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return handleVendorSync(request);
}

export async function POST(request: Request) {
  return handleVendorSync(request);
}
