import type { ContractItem } from "@/features/contracts/schema";
import type { KeyPoolListItem } from "@/features/key-pool/schema";
import type { Product } from "@/features/products/schema";

export type KeySourceMode = "fifo_pool" | "manual_paste";

function normalizeOptionalLabel(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed.toLowerCase() : null;
}

/**
 * Subscription products with fixed-month duration are typically purchased
 * Back-to-Back per customer contract rather than stockpiled in the Key Pool.
 */
export function isSubscriptionProduct(
  product: Pick<Product, "expiryMode"> | null | undefined,
): boolean {
  return product?.expiryMode === "fixed_months";
}

/**
 * Counts in-stock pool keys matching the exact FIFO criteria used by the backend.
 */
export function countMatchingPoolStock(
  inStockPool: readonly KeyPoolListItem[],
  criteria: {
    productId: string;
    version?: string | null;
    licenseTypeLabel?: string | null;
  },
): number {
  if (!criteria.productId) return 0;
  const targetVersion = normalizeOptionalLabel(criteria.version);
  const targetLicenseType = normalizeOptionalLabel(criteria.licenseTypeLabel);

  return inStockPool.filter((row) => {
    if (row.item.productId !== criteria.productId) return false;
    if (targetVersion && normalizeOptionalLabel(row.item.version) !== targetVersion) {
      return false;
    }
    if (
      targetLicenseType &&
      normalizeOptionalLabel(row.item.licenseTypeLabel) !== targetLicenseType
    ) {
      return false;
    }
    return true;
  }).length;
}

/**
 * Smart dual-path source selection:
 * - Subscription (`fixed_months`) -> ALWAYS recommend `manual_paste` (Back-to-Back).
 * - Perpetual / Vendor API -> recommend `fifo_pool` when matching stock exists,
 *   otherwise fall back to `manual_paste`.
 */
export function getRecommendedKeySourceMode(
  product: Pick<Product, "expiryMode"> | null | undefined,
  matchingStockCount: number,
): KeySourceMode {
  if (isSubscriptionProduct(product)) {
    return "manual_paste";
  }
  return matchingStockCount > 0 ? "fifo_pool" : "manual_paste";
}

/**
 * Prefers a non-subscription active product as the default selection when
 * importing stock into the Key Pool.
 */
export function pickPreferredPoolProduct(products: readonly Product[]): Product | undefined {
  const active = products.filter((p) => p.status === "active");
  return active.find((p) => !isSubscriptionProduct(p)) ?? active[0];
}

/**
 * Picks the first contract line item that still has unissued licenses,
 * falling back to the first item on the contract.
 */
export function pickNextPendingContractItem(
  items: readonly ContractItem[],
): ContractItem | null {
  return items.find((it) => it.issuedCount < it.quantity) ?? items[0] ?? null;
}
