import { NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE } from "@/lib/auth/admin-session";
import { buildCookieOptions } from "@/lib/auth/server-session";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, "", buildCookieOptions(0));
  return response;
}

/**
 * Safe cookie-clearing Route Handler for Server Layout live-revocation redirects.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const reason = url.searchParams.get("reason");
  const redirectUrl = new URL("/admin/login", url.origin);
  if (reason) {
    redirectUrl.searchParams.set("reason", reason);
  }
  const response = NextResponse.redirect(redirectUrl);
  response.cookies.set(ADMIN_SESSION_COOKIE, "", buildCookieOptions(0));
  return response;
}
