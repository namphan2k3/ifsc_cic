export type TaxLookupKind = "business" | "household";

export interface TaxLookupProviderRecord {
  taxCode: string;
  companyName: string;
  shortName: string | null;
  address: string | null;
  province: string | null;
  taxDepartment: string | null;
  taxStatus: string | null;
  isTaxActive: boolean | null;
  source: string | null;
}

export interface TaxLookupProviderResult {
  status: "found" | "not_found" | "unavailable";
  provider: string;
  record?: TaxLookupProviderRecord;
  message?: string;
}

/**
 * Pluggable Tax Code Lookup Provider interface.
 * Add a new provider by implementing this interface and registering it in
 * `src/lib/integrations/tax-lookup/index.ts` — zero changes needed in services or UI.
 */
export interface TaxLookupProvider {
  readonly name: string;
  isConfigured(): boolean;
  lookup(
    taxCode: string,
    kind: TaxLookupKind,
    signal: AbortSignal,
  ): Promise<TaxLookupProviderResult>;
}

export function extractProvinceFromAddress(address: string | null): string | null {
  if (!address) return null;
  const parts = address
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  let last = parts[parts.length - 1];
  if (!last) return null;
  if (/^việt nam$/i.test(last) && parts.length >= 2) {
    last = parts[parts.length - 2] ?? last;
  }
  return last.replace(/^(Thành phố|TP\.?|Tỉnh)\s+/i, "").trim() || null;
}

export function inferTaxStatusActive(statusText: string | null): boolean | null {
  if (!statusText) return null;
  const lower = statusText.toLowerCase();
  if (
    lower.includes("ngừng hoạt động") ||
    lower.includes("chấm dứt") ||
    lower.includes("giải thể") ||
    lower.includes("tạm nghỉ") ||
    lower.includes("không hoạt động")
  ) {
    return false;
  }
  if (lower.includes("đang hoạt động")) {
    return true;
  }
  return null;
}
