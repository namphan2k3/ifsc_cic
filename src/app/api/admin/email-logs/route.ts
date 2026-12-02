import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import {
  EmailLogStatusEnum,
  EmailTriggerTypeEnum,
} from "@/features/email-logs/schema";
import { emailLogsService } from "@/features/email-logs/service";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const url = new URL(request.url);
    const rawStatus = url.searchParams.get("status") ?? "all";
    const rawTrigger = url.searchParams.get("triggerType") ?? "all";

    const parsedStatus = EmailLogStatusEnum.safeParse(rawStatus);
    const parsedTrigger = EmailTriggerTypeEnum.safeParse(rawTrigger);

    const items = await emailLogsService.listLogs({
      status: parsedStatus.success ? parsedStatus.data : "all",
      triggerType: parsedTrigger.success ? parsedTrigger.data : "all",
      customerId: url.searchParams.get("customerId") || undefined,
      search: url.searchParams.get("search") || undefined,
      fromDate: url.searchParams.get("fromDate") || undefined,
      toDate: url.searchParams.get("toDate") || undefined,
    });

    return NextResponse.json({ data: items });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải lịch sử gửi email." },
      { status: 500 },
    );
  }
}
