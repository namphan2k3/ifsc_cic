import "server-only";
import { loadServerEnv } from "@/lib/env";
import { CassoIdkitTaxLookupAdapter } from "./casso-idkit.adapter";
import { VietQrLegacyTaxLookupAdapter } from "./vietqr-legacy.adapter";
import type {
  TaxLookupKind,
  TaxLookupProvider,
  TaxLookupProviderResult,
} from "./types";

export {
  extractProvinceFromAddress,
  inferTaxStatusActive,
  type TaxLookupKind,
  type TaxLookupProvider,
  type TaxLookupProviderRecord,
  type TaxLookupProviderResult,
} from "./types";
export {
  CassoIdkitTaxLookupAdapter,
  resetCassoJwtCacheForTest,
} from "./casso-idkit.adapter";
export { VietQrLegacyTaxLookupAdapter } from "./vietqr-legacy.adapter";

const DEFAULT_LOOKUP_TIMEOUT_MS = 3_000;

/**
 * Resolves the ordered provider chain based on `TAX_LOOKUP_PROVIDER`:
 * - `"auto"` (default): Casso Open Platform IDKit (if configured) -> VietQR v2 fallback.
 * - `"casso"`: Casso IDKit only.
 * - `"vietqr"`: Legacy VietQR v2 only.
 * - `"none"`: Disabled (manual entry only).
 *
 * To migrate to another tax provider later, add a new `TaxLookupProvider` adapter
 * and wire it here without touching `customersService` or UI components.
 */
export function resolveTaxLookupProviders(): TaxLookupProvider[] {
  const mode = loadServerEnv().TAX_LOOKUP_PROVIDER;
  if (mode === "none") return [];

  const casso = new CassoIdkitTaxLookupAdapter();
  const vietqr = new VietQrLegacyTaxLookupAdapter();

  if (mode === "casso") {
    return casso.isConfigured() ? [casso] : [];
  }
  if (mode === "vietqr") {
    return [vietqr];
  }

  const chain: TaxLookupProvider[] = [];
  if (casso.isConfigured()) chain.push(casso);
  chain.push(vietqr);
  return chain;
}

/**
 * Executes tax code lookup across the configured provider chain under a hard
 * `BR-2.3.3` timeout (default 3000ms). Stops immediately on `"found"` or
 * authoritative `"not_found"`; falls back to the next provider only on `"unavailable"`.
 */
export async function lookupTaxCodeExternal(
  taxCode: string,
  kind: TaxLookupKind,
  options?: {
    timeoutMs?: number;
    providers?: TaxLookupProvider[];
  },
): Promise<TaxLookupProviderResult> {
  const providers = options?.providers ?? resolveTaxLookupProviders();
  if (providers.length === 0) {
    return {
      status: "unavailable",
      provider: "none",
      message: "Tra cứu MST tự động đang tắt. Vui lòng nhập tay thông tin pháp nhân.",
    };
  }

  const controller = new AbortController();
  const timeoutMs = options?.timeoutMs ?? DEFAULT_LOOKUP_TIMEOUT_MS;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let lastUnavailable: TaxLookupProviderResult = {
      status: "unavailable",
      provider: providers[0]!.name,
    };

    for (const provider of providers) {
      if (controller.signal.aborted) break;
      const result = await provider.lookup(taxCode, kind, controller.signal);
      if (result.status === "found" || result.status === "not_found") {
        return result;
      }
      lastUnavailable = result;
    }

    return lastUnavailable;
  } finally {
    clearTimeout(timeoutId);
  }
}
