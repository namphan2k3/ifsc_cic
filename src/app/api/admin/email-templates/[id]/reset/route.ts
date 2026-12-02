import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { emailTemplatesService } from "@/features/email-templates/service";

interface RouteContext {
  params: { id: string };
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    await requireAdminSession(request, ["super_admin"]);
    const restored = await emailTemplatesService.resetTemplateToDefault(params.id);
    return NextResponse.json({ data: restored });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể khôi phục mặc định mẫu email.",
      },
      { status: 400 },
    );
  }
}
