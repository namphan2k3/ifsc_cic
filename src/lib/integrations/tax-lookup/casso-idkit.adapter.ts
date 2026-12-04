import "server-only";
import { z } from "zod";
import { loadServerEnv } from "@/lib/env";
import {
  extractProvinceFromAddress,
  inferTaxStatusActive,
  type TaxLookupKind,
  type TaxLookupProvider,
  type TaxLookupProviderResult,
} from "./types";

const DEFAULT_CASSO_BASE_URL = "https://openapi.casso.vn";
const TOKEN_REFRESH_BUFFER_MS = 60_000;

const CassoTokenResponseSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive().optional(),
  exp: z.number().positive().optional(),
});

const CassoEntitySchema = z.object({
  taxCode: z.string().optional(),
  name: z.string().optional(),
  shortName: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  taxDepartment: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  source: z.string().nullable().optional(),
});

const CassoLookupResponseSchema = z.object({
  business: CassoEntitySchema.nullable().optional(),
  household: CassoEntitySchema.nullable().optional(),
});

interface CachedJwtEntry {
  cacheKey: string;
  token: string;
  expiresAtMs: number;
}

const globalForCasso = globalThis as typeof globalThis & {
  __cicLicenseCassoJwt?: CachedJwtEntry | null;
  __cicLicenseCassoJwtInflight?: Promise<string> | null;
};

export function resetCassoJwtCacheForTest(): void {
  globalForCasso.__cicLicenseCassoJwt = null;
  globalForCasso.__cicLicenseCassoJwtInflight = null;
}

function getCassoConfig() {
  const env = loadServerEnv();
  const baseUrl = (env.CASSO_IDKIT_BASE_URL || DEFAULT_CASSO_BASE_URL).replace(/\/+$/, "");
  const appId = env.CASSO_IDKIT_APP_ID?.trim() || "";
  const appSecret = env.CASSO_IDKIT_APP_SECRET?.trim() || "";
  return { baseUrl, appId, appSecret };
}

async function fetchFreshJwt(
  baseUrl: string,
  appId: string,
  appSecret: string,
  signal: AbortSignal,
): Promise<string> {
  const res = await fetch(`${baseUrl}/oauth/token`, {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ app_id: appId, app_secret: appSecret }),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`CASSO_OAUTH_HTTP_${res.status}`);
  }

  const rawJson: unknown = await res.json();
  const parsed = CassoTokenResponseSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new Error("CASSO_OAUTH_INVALID_PAYLOAD");
  }

  const now = Date.now();
  const expiresAtMs = parsed.data.exp
    ? parsed.data.exp * 1000
    : now + (parsed.data.expires_in ?? 900) * 1000;

  globalForCasso.__cicLicenseCassoJwt = {
    cacheKey: `${baseUrl}|${appId}`,
    token: parsed.data.access_token,
    expiresAtMs,
  };
  return parsed.data.access_token;
}

async function getCachedJwt(
  baseUrl: string,
  appId: string,
  appSecret: string,
  signal: AbortSignal,
  forceRefresh = false,
): Promise<string> {
  const cacheKey = `${baseUrl}|${appId}`;
  const cached = globalForCasso.__cicLicenseCassoJwt;
  if (
    !forceRefresh &&
    cached &&
    cached.cacheKey === cacheKey &&
    cached.expiresAtMs - TOKEN_REFRESH_BUFFER_MS > Date.now()
  ) {
    return cached.token;
  }

  if (forceRefresh) {
    globalForCasso.__cicLicenseCassoJwt = null;
  }

  if (!globalForCasso.__cicLicenseCassoJwtInflight) {
    globalForCasso.__cicLicenseCassoJwtInflight = fetchFreshJwt(
      baseUrl,
      appId,
      appSecret,
      signal,
    ).finally(() => {
      globalForCasso.__cicLicenseCassoJwtInflight = null;
    });
  }

  return globalForCasso.__cicLicenseCassoJwtInflight;
}

/**
 * Official Casso Open Platform IDKit Adapter (`openapi.casso.vn/idkit/v1`).
 * Supports OAuth2 JWT caching (~14m), 1x 401 refresh retry, businesses (10 / 10-3),
 * and households (12 digits). Credentials stay strictly server-side in env.
 */
export class CassoIdkitTaxLookupAdapter implements TaxLookupProvider {
  readonly name = "casso_idkit";

  isConfigured(): boolean {
    const { appId, appSecret } = getCassoConfig();
    return Boolean(appId && appSecret);
  }

  async lookup(
    taxCode: string,
    kind: TaxLookupKind,
    signal: AbortSignal,
  ): Promise<TaxLookupProviderResult> {
    const { baseUrl, appId, appSecret } = getCassoConfig();
    if (!appId || !appSecret) {
      return { status: "unavailable", provider: this.name };
    }

    const endpointPath =
      kind === "household"
        ? `/idkit/v1/household/${encodeURIComponent(taxCode)}`
        : `/idkit/v1/business/${encodeURIComponent(taxCode)}`;

    try {
      let token = await getCachedJwt(baseUrl, appId, appSecret, signal, false);
      let res = await fetch(`${baseUrl}${endpointPath}`, {
        signal,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      });

      if (res.status === 401) {
        token = await getCachedJwt(baseUrl, appId, appSecret, signal, true);
        res = await fetch(`${baseUrl}${endpointPath}`, {
          signal,
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
          cache: "no-store",
        });
      }

      if (res.status === 404 || res.status === 400) {
        return {
          status: "not_found",
          provider: this.name,
          message: `Không tìm thấy MST "${taxCode}" trên cổng Tổng cục Thuế.`,
        };
      }

      if (!res.ok) {
        return {
          status: "unavailable",
          provider: this.name,
          message: `Cổng Casso IDKit tạm thời không khả dụng (HTTP ${res.status}).`,
        };
      }

      const rawJson: unknown = await res.json();
      const parsed = CassoLookupResponseSchema.safeParse(rawJson);
      const entity = parsed.success
        ? (parsed.data.business ?? parsed.data.household ?? null)
        : null;

      if (!entity?.name || entity.name.trim().length === 0) {
        return {
          status: "not_found",
          provider: this.name,
          message: `Không tìm thấy thông tin pháp nhân cho MST "${taxCode}".`,
        };
      }

      const address = entity.address?.trim() || null;
      const taxStatus = entity.status?.trim() || null;

      return {
        status: "found",
        provider: this.name,
        record: {
          taxCode: entity.taxCode?.trim() || taxCode,
          companyName: entity.name.trim(),
          shortName: entity.shortName?.trim() || null,
          address,
          province: extractProvinceFromAddress(address),
          taxDepartment: entity.taxDepartment?.trim() || null,
          taxStatus,
          isTaxActive: inferTaxStatusActive(taxStatus),
          source: entity.source?.trim() || "https://www.gdt.gov.vn",
        },
      };
    } catch {
      return {
        status: "unavailable",
        provider: this.name,
      };
    }
  }
}
