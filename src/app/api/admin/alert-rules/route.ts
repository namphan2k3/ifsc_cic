import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { DuplicateAlertRuleError } from "@/features/alert-rules/schema";
import { alertRulesService } from "@/features/alert-rules/service";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin"]);
    const items = await alertRulesService.listAlertRules();
    return NextResponse.json({ data: items });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải cấu hình lịch nhắc hạn." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin"]);
    const body: unknown = await request.json();
    const created = await alertRulesService.createAlertRule(body);
    return NextResponse.json({ data: created }, { status: 201 });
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
            : "Không thể tạo cấu hình lịch nhắc hạn.",
      },
      { status: 400 },
    );
  }
}
