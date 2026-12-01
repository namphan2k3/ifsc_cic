import { NextResponse } from "next/server";
import { PORTAL_SESSION_COOKIE } from "@/lib/auth/portal-session";
import { buildCookieOptions } from "@/lib/auth/server-session";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(PORTAL_SESSION_COOKIE, "", buildCookieOptions(0));
  return response;
}
