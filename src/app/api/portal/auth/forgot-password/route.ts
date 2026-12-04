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
    assertAuthRateLimitAllowed({
      scope: "portal_forgot_password",
      ip: clientIp,
      maxIpAttempts: 5,
    });
    recordAuthAttempt({
      scope: "portal_forgot_password",
      ip: clientIp,
      maxIpAttempts: 5,
    });

    const body: unknown = await request.json();
    const origin = new URL(request.url).origin;
    const result = await customerContactsService.requestPasswordReset(body, origin);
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
    const message = err instanceof Error ? err.message : "Yêu cầu đặt lại mật khẩu thất bại.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
