import { describe, expect, it } from "vitest";
import {
  countMatchingPoolStock,
  getRecommendedKeySourceMode,
  isSubscriptionProduct,
  pickNextPendingContractItem,
  pickPreferredPoolProduct,
} from "@/lib/key-source-policy";
import type { ContractItem } from "@/features/contracts/schema";
import type { KeyPoolListItem } from "@/features/key-pool/schema";
import type { Product } from "@/features/products/schema";

const SUBSCRIPTION_PRODUCT: Pick<Product, "id" | "status" | "expiryMode"> = {
  id: "prod-sub",
  status: "active",
  expiryMode: "fixed_months",
};

const PERPETUAL_PRODUCT: Pick<Product, "id" | "status" | "expiryMode"> = {
  id: "prod-perp",
  status: "active",
  expiryMode: "perpetual",
};

const VENDOR_API_PRODUCT: Pick<Product, "id" | "status" | "expiryMode"> = {
  id: "prod-api",
  status: "active",
  expiryMode: "vendor_api",
};

function makePoolRow(
  productId: string,
  version: string | null,
  licenseTypeLabel: string | null,
): KeyPoolListItem {
  return {
    productCode: "P",
    productName: "Product",
    vendorName: "Vendor",
    expiryMode: "perpetual",
    isMasked: false,
    item: {
      id: "id-1",
      productId,
      keyCode: "KEY-0001",
      version,
      licenseTypeLabel,
      poolStatus: "in_stock",
      vendorStatus: "initialized",
      expiredAt: null,
      allocatedLicenseKeyId: null,
      allocatedAt: null,
      importedBy: "Admin",
      note: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  };
}

describe("Dual-Path Key Source Policy (Back-to-Back Subscription vs. Perpetual Stock Pool)", () => {
  it("always recommends manual_paste for fixed_months subscription products even if stock > 0", () => {
    expect(isSubscriptionProduct(SUBSCRIPTION_PRODUCT)).toBe(true);
    expect(getRecommendedKeySourceMode(SUBSCRIPTION_PRODUCT, 0)).toBe("manual_paste");
    expect(getRecommendedKeySourceMode(SUBSCRIPTION_PRODUCT, 25)).toBe("manual_paste");
  });

  it("recommends fifo_pool for perpetual / vendor_api products when stock > 0, and manual_paste when stock is 0", () => {
    expect(isSubscriptionProduct(PERPETUAL_PRODUCT)).toBe(false);
    expect(getRecommendedKeySourceMode(PERPETUAL_PRODUCT, 3)).toBe("fifo_pool");
    expect(getRecommendedKeySourceMode(PERPETUAL_PRODUCT, 0)).toBe("manual_paste");
    expect(getRecommendedKeySourceMode(VENDOR_API_PRODUCT, 1)).toBe("fifo_pool");
    expect(getRecommendedKeySourceMode(VENDOR_API_PRODUCT, 0)).toBe("manual_paste");
  });

  it("counts matching pool stock consistently with backend FIFO version & license-type rules", () => {
    const pool = [
      makePoolRow("prod-perp", "2025", "Standalone"),
      makePoolRow("prod-perp", "2025", "Network"),
      makePoolRow("prod-perp", "2026", "Standalone"),
      makePoolRow("prod-other", "2025", "Standalone"),
    ];
    expect(countMatchingPoolStock(pool, { productId: "prod-perp" })).toBe(3);
    expect(countMatchingPoolStock(pool, { productId: "prod-perp", version: "2025" })).toBe(2);
    expect(
      countMatchingPoolStock(pool, {
        productId: "prod-perp",
        version: "2025",
        licenseTypeLabel: "standalone",
      }),
    ).toBe(1);
    expect(countMatchingPoolStock(pool, { productId: "prod-perp", version: "2027" })).toBe(0);
  });

  it("prefers non-subscription active products as default for Key Pool imports", () => {
    const products = [
      SUBSCRIPTION_PRODUCT as Product,
      PERPETUAL_PRODUCT as Product,
    ];
    expect(pickPreferredPoolProduct(products)?.id).toBe("prod-perp");
    expect(pickPreferredPoolProduct([SUBSCRIPTION_PRODUCT as Product])?.id).toBe("prod-sub");
  });

  it("picks the first unfinished contract item before falling back to the first item", () => {
    const items = [
      { id: "it-1", quantity: 3, issuedCount: 3 } as ContractItem,
      { id: "it-2", quantity: 5, issuedCount: 1 } as ContractItem,
    ];
    expect(pickNextPendingContractItem(items)?.id).toBe("it-2");

    const allDone = [
      { id: "it-1", quantity: 3, issuedCount: 3 } as ContractItem,
      { id: "it-2", quantity: 5, issuedCount: 5 } as ContractItem,
    ];
    expect(pickNextPendingContractItem(allDone)?.id).toBe("it-1");
  });
});
