import { NextResponse } from "next/server";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import { handoverDocumentsService } from "@/features/handover-documents/service";

export async function GET(
  request: Request,
  context: { params: { code: string } },
) {
  const ip = extractClientIp(request);
  const limit = checkRateLimit(`public-verify:${ip}`, 25, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Bạn tra cứu quá nhanh. Vui lòng thử lại sau ít phút." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  const rawCode = context.params.code?.trim();
  if (!rawCode || rawCode.length < 6 || rawCode.length > 48) {
    return NextResponse.json(
      { error: "Mã xác thực không hợp lệ." },
      { status: 404 },
    );
  }

  const verified = await handoverDocumentsService.verifyPublicByCode(rawCode);
  if (!verified) {
    return NextResponse.json(
      { error: "Không tìm thấy văn bản khớp với mã xác thực này." },
      { status: 404 },
    );
  }

  return NextResponse.json(
    { data: verified },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
