import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { keyCheckLogsService } from "@/features/key-check-logs/service";

interface RouteContext {
  params: { id: string };
}

export async function GET(request: Request, { params }: RouteContext) {
  try {
    await requireAdminSession(request);
    const logs = await keyCheckLogsService.listLogsByLicenseKeyId(params.id);
    return NextResponse.json({ data: logs });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải lịch sử kiểm tra OpenAPI hãng." },
      { status: 500 },
    );
  }
}
