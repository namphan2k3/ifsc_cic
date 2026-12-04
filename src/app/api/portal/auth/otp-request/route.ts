import { NextResponse } from "next/server";
import {
  AuthRateLimitError,
  assertAuthRateLimitAllowed,
  extractAuthClientIp,
  recordAuthAttempt,
} from "@/lib/auth/login-rate-limit";
import { customerContactsService } from "@/features/customer-contacts/service";

export async function POST(request: Request) {
  const clientIp = extractAuthClientIp(request);

  try {
    // docs/09 §2.6: Strict 5 requests / 15 minutes / IP rate limit
    assertAuthRateLimitAllowed({
      scope: "portal_otp_request",
      ip: clientIp,
      maxIpAttempts: 5,
    });
    recordAuthAttempt({
      scope: "portal_otp_request",
      ip: clientIp,
      maxIpAttempts: 5,
    });

    const body: unknown = await request.json();
    const result = await customerContactsService.requestLoginOtp(body);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthRateLimitError) {
      return NextResponse.json(
        { error: err.message },
        {
          status: 429,
          headers: { "Retry-After": String(err.retryAfterSeconds) },
        },
      );
    }
    const message = err instanceof Error ? err.message : "Không thể gửi mã OTP lúc này.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
