import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { keyPoolService } from "@/features/key-pool/service";

export async function POST(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const rawBody: unknown = await request.json();
    const preview = await keyPoolService.previewSmartPaste(rawBody);
    return NextResponse.json({ data: preview });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể kiểm tra danh sách Key vừa dán.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
