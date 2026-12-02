import { NextRequest, NextResponse } from "next/server";
import { isCustomPortalHostname } from "@/lib/portal-href";

const PORTAL_SHORT_PREFIXES = [
  "/login",
  "/forgot-password",
  "/reset-password",
  "/cic-keys",
  "/internal-keys",
  "/support",
  "/profile",
];

function isAllowedPortalApi(pathname: string): boolean {
  return (
    pathname === "/api/health" ||
    pathname.startsWith("/api/portal/") ||
    pathname.startsWith("/api/public/")
  );
}

/**
 * Domain isolation middleware for `qlkh.cic.com.vn` (`PORTAL_HOSTNAME`):
 * - Inactive on localhost/Admin host so both `/admin` and `/portal` remain accessible in dev.
 * - On `PORTAL_HOSTNAME`:
 *   1. Strict API allowlist (`/api/portal/**`, `/api/public/**`, `/api/health`); all other `/api/**` -> 404 JSON.
 *   2. Blocks `/admin` & `/admin/**` -> 404.
 *   3. 308 redirects `/portal/**` to canonical short paths (`/`, `/cic-keys`, ...).
 *   4. Rewrites short portal paths to `/portal/**` with `x-cic-portal-host: 1` header.
 */
export function middleware(request: NextRequest) {
  const rawHost =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const portalHostname = process.env.PORTAL_HOSTNAME ?? "qlkh.cic.com.vn";

  if (!isCustomPortalHostname(rawHost, portalHostname)) {
    return NextResponse.next();
  }

  const { pathname, search } = request.nextUrl;

  // 1. Strict API allowlist on Portal domain
  if (pathname.startsWith("/api/")) {
    if (isAllowedPortalApi(pathname)) {
      return NextResponse.next();
    }
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  // 2. Block Admin routes completely on Portal domain
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return new NextResponse("Not Found", { status: 404 });
  }

  // 3. Pass through public standalone routes & Next static assets
  if (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/images/") ||
    pathname.startsWith("/verify/") ||
    pathname.startsWith("/checkin/") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  // 4. Canonicalize `/portal` or `/portal/...` to short URLs (308)
  if (pathname === "/portal" || pathname === "/portal/") {
    const target = request.nextUrl.clone();
    target.pathname = "/";
    return NextResponse.redirect(target, 308);
  }
  if (pathname.startsWith("/portal/")) {
    const target = request.nextUrl.clone();
    target.pathname = pathname.slice("/portal".length) || "/";
    return NextResponse.redirect(target, 308);
  }

  // 5. Rewrite short portal paths -> `/portal/**`
  const isRoot = pathname === "/";
  const isKnownPortalShort = PORTAL_SHORT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (isRoot || isKnownPortalShort) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = isRoot ? "/portal" : `/portal${pathname}`;
    rewriteUrl.search = search;

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-cic-portal-host", "1");
    return NextResponse.rewrite(rewriteUrl, {
      request: { headers: requestHeaders },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
