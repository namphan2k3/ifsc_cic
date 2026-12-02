import { NextResponse } from "next/server";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import { CheckinTokenGoneError } from "@/features/self-checkin/schema";
import { selfCheckinService } from "@/features/self-checkin/service";

interface RouteContext {
  params: { token: string };
}

const GENERIC_EXPIRED_MSG =
  "Liên kết giao bản quyền này đã hoàn tất khai báo hoặc hết thời hạn hiệu lực. Vui lòng liên hệ bộ phận CNTT của đơn vị.";

export async function GET(request: Request, context: RouteContext) {
  const ip = extractClientIp(request);
  const rl = checkRateLimit(`public-checkin:${ip}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  const data = await selfCheckinService.getPublicContext(context.params.token);
  if (!data) {
    return NextResponse.json({ error: GENERIC_EXPIRED_MSG }, { status: 410 });
  }

  return NextResponse.json(
    { data },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request, context: RouteContext) {
  const ip = extractClientIp(request);
  const rl = checkRateLimit(`public-checkin:${ip}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  try {
    const body: unknown = await request.json();
    const result = await selfCheckinService.submitPublicCheckin(
      context.params.token,
      body,
    );
    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof CheckinTokenGoneError) {
      return NextResponse.json({ error: error.message }, { status: 410 });
    }
    const message =
      error instanceof Error
        ? error.message
        : "Không thể gửi khai báo máy tính lúc này.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
