import { NextResponse } from "next/server";
import {
  PORTAL_SESSION_COOKIE,
  createPortalSessionToken,
} from "@/lib/auth/portal-session";
import {
  AuthRateLimitError,
  assertAuthRateLimitAllowed,
  clearAuthAttempts,
  extractAuthClientIp,
  recordAuthAttempt,
} from "@/lib/auth/login-rate-limit";
import { buildCookieOptions } from "@/lib/auth/server-session";
import { customerContactsService } from "@/features/customer-contacts/service";

const PORTAL_SESSION_TTL = 60 * 60 * 24 * 7;

export async function POST(request: Request) {
  const clientIp = extractAuthClientIp(request);
  let identifierHint: string | null = null;

  try {
    const body: unknown = await request.json();
    if (
      body &&
      typeof body === "object" &&
      "identifier" in body &&
      typeof (body as { identifier?: unknown }).identifier === "string"
    ) {
      identifierHint = (body as { identifier: string }).identifier;
    }

    assertAuthRateLimitAllowed({
      scope: "portal_login",
      ip: clientIp,
      identifier: identifierHint,
    });

    const result = await customerContactsService.authenticateByPassword(body);
    clearAuthAttempts({
      scope: "portal_login",
      ip: clientIp,
      identifier: identifierHint,
    });

    if (result.status === "select_company") {
      return NextResponse.json({
        status: "select_company",
        companies: result.companies,
      });
    }

    const token = createPortalSessionToken(
      {
        sub: result.contact.id,
        customerId: result.customer.id,
        email: result.contact.email,
        username: result.contact.username ?? result.contact.email,
        fullName: result.contact.fullName,
        companyName: result.customer.companyName,
        taxCode: result.customer.taxCode,
      },
      PORTAL_SESSION_TTL,
    );

    const response = NextResponse.json({
      status: "authenticated",
      data: {
        contact: result.contact,
        customer: result.customer,
      },
    });
    response.cookies.set(
      PORTAL_SESSION_COOKIE,
      token,
      buildCookieOptions(PORTAL_SESSION_TTL),
    );
    return response;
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

    recordAuthAttempt({
      scope: "portal_login",
      ip: clientIp,
      identifier: identifierHint,
    });
    const message = err instanceof Error ? err.message : "Đăng nhập thất bại.";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
