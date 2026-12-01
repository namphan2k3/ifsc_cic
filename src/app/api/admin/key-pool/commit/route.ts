import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { keyPoolService } from "@/features/key-pool/service";

export async function POST(request: Request) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
    ]);
    const rawBody: unknown = await request.json();
    const result = await keyPoolService.commitSmartPaste(rawBody, session.fullName);
    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể nhập lô Key vào Kho.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
