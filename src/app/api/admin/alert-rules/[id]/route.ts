import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { DuplicateAlertRuleError } from "@/features/alert-rules/schema";
import { alertRulesService } from "@/features/alert-rules/service";

interface RouteContext {
  params: { id: string };
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    await requireAdminSession(request, ["super_admin"]);
    const body: unknown = await request.json();
    const updated = await alertRulesService.updateAlertRule(params.id, body);
    return NextResponse.json({ data: updated });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (err instanceof DuplicateAlertRuleError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể cập nhật lịch nhắc hạn.",
      },
      { status: 400 },
    );
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    await requireAdminSession(request, ["super_admin"]);
    await alertRulesService.deleteAlertRule(params.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể xóa cấu hình lịch nhắc hạn.",
      },
      { status: 400 },
    );
  }
}
