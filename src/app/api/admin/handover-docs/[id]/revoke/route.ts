import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { handoverDocumentsService } from "@/features/handover-documents/service";

export async function POST(
  request: Request,
  context: { params: { id: string } },
) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const rawBody: unknown = await request.json();
    const updated = await handoverDocumentsService.revokeDocument(
      context.params.id,
      rawBody,
    );
    return NextResponse.json({ data: updated });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể thu hồi văn bản.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
