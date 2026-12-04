import "server-only";
import { z } from "zod";
import {
  extractProvinceFromAddress,
  type TaxLookupKind,
  type TaxLookupProvider,
  type TaxLookupProviderResult,
} from "./types";

const VietQrResponseSchema = z.object({
  code: z.string().optional(),
  desc: z.string().optional(),
  data: z
    .object({
      id: z.string().optional(),
      name: z.string().optional(),
      shortName: z.string().nullable().optional(),
      address: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
});

/**
 * Legacy VietQR v2 Business Tax Code Lookup Adapter (`api.vietqr.io/v2/business`).
 * Kept cleanly as a zero-config fallback when Casso IDKit is unconfigured or rate-limited.
 */
export class VietQrLegacyTaxLookupAdapter implements TaxLookupProvider {
  readonly name = "vietqr_legacy";

  isConfigured(): boolean {
    return true;
  }

  async lookup(
    taxCode: string,
    kind: TaxLookupKind,
    signal: AbortSignal,
  ): Promise<TaxLookupProviderResult> {
    if (kind === "household") {
      return { status: "unavailable", provider: this.name };
    }

    try {
      const res = await fetch(
        `https://api.vietqr.io/v2/business/${encodeURIComponent(taxCode)}`,
        {
          signal,
          headers: { Accept: "application/json" },
          cache: "no-store",
        },
      );
      if (!res.ok) {
        return { status: "unavailable", provider: this.name };
      }

      const rawJson: unknown = await res.json();
      const parsed = VietQrResponseSchema.safeParse(rawJson);
      if (!parsed.success) {
        return { status: "unavailable", provider: this.name };
      }

      if (parsed.data.code === "51" || parsed.data.code === "52") {
        return {
          status: "not_found",
          provider: this.name,
          message: `Không tìm thấy MST "${taxCode}" trên cổng tra cứu.`,
        };
      }

      if (parsed.data.code !== "00" || !parsed.data.data?.name?.trim()) {
        return { status: "unavailable", provider: this.name };
      }

      const address = parsed.data.data.address?.trim() || null;
      return {
        status: "found",
        provider: this.name,
        record: {
          taxCode: parsed.data.data.id?.trim() || taxCode,
          companyName: parsed.data.data.name.trim(),
          shortName: parsed.data.data.shortName?.trim() || null,
          address,
          province: extractProvinceFromAddress(address),
          taxDepartment: null,
          taxStatus: null,
          isTaxActive: null,
          source: "https://api.vietqr.io",
        },
      };
    } catch {
      return { status: "unavailable", provider: this.name };
    }
  }
}
