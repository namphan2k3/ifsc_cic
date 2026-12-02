import { NextResponse } from "next/server";
import { PORTAL_SESSION_COOKIE } from "@/lib/auth/portal-session";
import { buildCookieOptions } from "@/lib/auth/server-session";
import { isCustomPortalHostname, portalHref } from "@/lib/portal-href";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(PORTAL_SESSION_COOKIE, "", buildCookieOptions(0));
  return response;
}

/**
 * Safe cookie-clearing Route Handler for Server Layout live-revocation redirects
 * (`BR-4.1.1` / `Phase 4 Section 7 #2`): avoids calling `cookies().delete()` in Server Components.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const reason = url.searchParams.get("reason");
  const rawHost =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const useShort = isCustomPortalHostname(rawHost);

  const loginPath = portalHref("/portal/login", useShort);
  const redirectUrl = new URL(loginPath, url.origin);
  if (reason) {
    redirectUrl.searchParams.set("reason", reason);
  }

  const response = NextResponse.redirect(redirectUrl);
  response.cookies.set(PORTAL_SESSION_COOKIE, "", buildCookieOptions(0));
  return response;
}
