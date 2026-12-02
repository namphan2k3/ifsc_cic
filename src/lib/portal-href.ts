/**
 * Normalizes a `Host` or multi-hop `X-Forwarded-Host` header
 * (e.g., `"qlkh.cic.com.vn:443, internal-upstream"` -> `"qlkh.cic.com.vn"`).
 */
export function extractPrimaryHostname(rawHost: string | null | undefined): string {
  if (!rawHost) return "";
  const firstHop = rawHost.split(",")[0]?.trim() ?? "";
  return firstHop.replace(/:\d+$/, "").toLowerCase();
}

export function isCustomPortalHostname(
  rawHost: string | null | undefined,
  configuredPortalHostname: string | undefined = process.env.PORTAL_HOSTNAME,
): boolean {
  const target = extractPrimaryHostname(configuredPortalHostname);
  if (!target) return false;
  const incoming = extractPrimaryHostname(rawHost);
  return incoming.length > 0 && incoming === target;
}

/**
 * Builds canonical Portal links so Next.js RSC Prefetch never triggers 308 redirects
 * when served on `qlkh.cic.com.vn` (`Phase 4 Section 7 #1`).
 */
export function portalHref(path: string, useShortDomainPaths: boolean): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (!useShortDomainPaths) {
    if (normalized === "/" || normalized === "/portal") return "/portal";
    return normalized.startsWith("/portal/") ? normalized : `/portal${normalized}`;
  }
  if (normalized === "/portal" || normalized === "/portal/") return "/";
  if (normalized.startsWith("/portal/")) {
    return normalized.slice("/portal".length) || "/";
  }
  return normalized;
}
