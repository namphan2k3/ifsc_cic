import { NextResponse } from "next/server";
import {
  requirePortalSession,
  UnauthorizedPortalError,
} from "@/lib/auth/portal-session";
import { portalWorkspaceService } from "@/features/portal-workspace/service";

interface RouteContext {
  params: { id: string };
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const session = await requirePortalSession(request);
    const origin = new URL(request.url).origin;
    const { buffer, filename } =
      await portalWorkspaceService.buildPortalHandoverDocx(
        context.params.id,
        session.customerId,
        origin,
      );

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof UnauthorizedPortalError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không tìm thấy văn bản.";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
