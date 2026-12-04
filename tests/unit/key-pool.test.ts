import { beforeEach, describe, expect, it } from "vitest";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { sanitizeLicenseKey } from "@/lib/erp-seam";
import { keyPoolService } from "@/features/key-pool/service";

const PRODUCT_ENJICAD = "11111111-1111-4111-8111-111111111101";
const PRODUCT_PLAXIS = "11111111-1111-4111-8111-111111111103";

describe("Key Pool service & Smart Paste rules (Mốc 3.1)", () => {
  beforeEach(() => {
    resetRepositoriesForTest();
  });

  it("sanitizes invisible characters, quotes, and detects Vietnamese diacritics (BR-3.1.1)", () => {
    const dirty = sanitizeLicenseKey('\u200B"ENJI-2026-CLEAN-001"\uFEFF\u00A0');
    expect(dirty.cleaned).toBe("ENJI-2026-CLEAN-001");
    expect(dirty.canonical).toBe("ENJI-2026-CLEAN-001");
    expect(dirty.hadHiddenChars).toBe(true);
    expect(dirty.hasVietnameseDiacritics).toBe(false);

    const telex = sanitizeLicenseKey("ENJI-2026-PRÔ-0002");
    expect(telex.hasVietnameseDiacritics).toBe(true);
  });

  it("classifies valid, hidden-char, in-batch case-insensitive duplicates, active DB duplicates, and allows retired re-import (BR-3.1.2)", async () => {
    const rawText = [
      "",
      '\u200B"ENJI-2026-NEW-1001"\u00A0',
      "enji-2026-new-1001", // in-batch duplicate (case-insensitive)
      "ENJI-2025-PRO-91A4-0011", // already active in mock seed
      "ENJI-2025-OLD-0000-RETIRED", // retired in seed -> MUST be allowed by Partial Unique!
      "ENJI-PRÔ-VIET-9999", // Vietnamese diacritic error
      "ABC", // too short
      "   ",
    ].join("\n");

    const preview = await keyPoolService.previewSmartPaste({
      productId: PRODUCT_ENJICAD,
      version: "2026",
      licenseTypeLabel: "Standalone (Đơn máy)",
      rawText,
    });

    expect(preview.totalNonEmptyLines).toBe(6);
    expect(preview.validCount).toBe(2); // ENJI-2026-NEW-1001 + ENJI-2025-OLD-0000-RETIRED
    expect(preview.duplicateInBatchCount).toBe(1);
    expect(preview.duplicateInDbCount).toBe(1);
    expect(preview.warningOrInvalidCount).toBe(2);

    const committed = await keyPoolService.commitSmartPaste(
      {
        productId: PRODUCT_ENJICAD,
        version: "2026",
        licenseTypeLabel: "Standalone (Đơn máy)",
        rawText,
        note: "Lô test Smart Paste",
      },
      "Nguyễn Văn Test",
    );

    expect(committed.insertedCount).toBe(2);
    expect(committed.skippedCount).toBe(4);
    expect(committed.items[0]?.item.importedBy).toBe("Nguyễn Văn Test");
  });

  it("withdraws FIFO strictly matching (productId, version, licenseTypeLabel) without grabbing older version stock (BR-3.1.3)", async () => {
    // Seed has two v2025 keys (Nov 20, Nov 21) and one v2026 key (Nov 28) for PRODUCT_ENJICAD.
    const picked2026 = await keyPoolService.withdrawFifoForAllocation({
      productId: PRODUCT_ENJICAD,
      version: "2026",
      licenseTypeLabel: "Standalone (Đơn máy)",
      quantity: 1,
    });

    expect(picked2026).toHaveLength(1);
    expect(picked2026[0]?.keyCode).toBe("ENJI-2026-PRO-77C2-0019");
    expect(picked2026[0]?.poolStatus).toBe("allocated");

    // Requesting another v2026 key must throw stock shortage rather than pulling v2025 stock
    await expect(
      keyPoolService.withdrawFifoForAllocation({
        productId: PRODUCT_ENJICAD,
        version: "2026",
        licenseTypeLabel: "Standalone (Đơn máy)",
        quantity: 1,
      }),
    ).rejects.toThrow("Kho chỉ còn 0 Key phù hợp sẵn sàng");
  });

  it("blocks retiring allocated keys, allows retiring in_stock keys, and supports BD-10 return to pool (BR-3.1.4)", async () => {
    const allocatedId = "55555555-5555-4555-8555-555555555505";
    await expect(
      keyPoolService.updateOrRetireKeyPoolItem(allocatedId, { action: "retire" }),
    ).rejects.toThrow("Không thể hủy Key đã xuất cấp");

    const inStockId = "55555555-5555-4555-8555-555555555504";
    const retired = await keyPoolService.updateOrRetireKeyPoolItem(inStockId, {
      action: "retire",
      note: "Nhập nhầm lô",
    });
    expect(retired.item.poolStatus).toBe("retired");

    // Return allocated perpetual key (66666666-6666-4666-8666-666666666604) back to in_stock
    const returned = await keyPoolService.returnKeyToPoolByLicenseKeyId(
      "66666666-6666-4666-8666-666666666604",
    );
    expect(returned).not.toBeNull();
    expect(returned?.poolStatus).toBe("in_stock");
    expect(returned?.allocatedLicenseKeyId).toBeNull();
  });

  it("masks key codes when listing for sales_viewer role", async () => {
    const masked = await keyPoolService.listKeyPool(
      { productId: PRODUCT_PLAXIS },
      { maskKeys: true },
    );
    expect(masked.length).toBeGreaterThan(0);
    for (const row of masked) {
      expect(row.isMasked).toBe(true);
      expect(row.item.keyCode).toContain("••••");
    }
  });

  it("supports atomic bulk update and bulk retire for in_stock keys while rejecting allocated keys", async () => {
    const committed = await keyPoolService.commitSmartPaste(
      {
        productId: PRODUCT_ENJICAD,
        version: "2025",
        licenseTypeLabel: "Standalone (Đơn máy)",
        rawText: "BULK-KEY-0001\nBULK-KEY-0002",
        note: "Nhập nhầm bản 2025",
      },
      "QA Operator",
    );
    const ids = committed.items.map((r) => r.item.id);
    const allocatedId = "55555555-5555-4555-8555-555555555505";

    // Reject if no field selected
    await expect(
      keyPoolService.bulkUpdateKeyPoolItems({ ids }),
    ).rejects.toThrow("ít nhất 1 thông tin");

    // Reject atomically if batch includes an allocated key
    await expect(
      keyPoolService.bulkUpdateKeyPoolItems({
        ids: [...ids, allocatedId],
        version: "2027",
      }),
    ).rejects.toThrow("không ở trạng thái Trong kho");

    // Bulk update SKU + version + note across both keys
    const bulkUpdated = await keyPoolService.bulkUpdateKeyPoolItems({
      ids,
      productId: PRODUCT_PLAXIS,
      version: "2027",
      note: "Đã chuyển sang đúng SKU Plaxis 2027",
    });
    expect(bulkUpdated.updatedCount).toBe(2);
    expect(bulkUpdated.items.every((r) => r.item.productId === PRODUCT_PLAXIS)).toBe(true);
    expect(bulkUpdated.items.every((r) => r.item.version === "2027")).toBe(true);
    expect(bulkUpdated.items.every((r) => r.item.note === "Đã chuyển sang đúng SKU Plaxis 2027")).toBe(true);

    // Reject bulk retire if batch includes an allocated key
    await expect(
      keyPoolService.bulkRetireKeyPoolItems({
        ids: [...ids, allocatedId],
        reason: "Hủy thử",
      }),
    ).rejects.toThrow("đã xuất cấp cho khách hàng");

    // Bulk retire both in_stock keys atomically with shared reason
    const bulkRetired = await keyPoolService.bulkRetireKeyPoolItems({
      ids,
      reason: "Hủy cả lô do đối tác cấp lại dải mới",
    });
    expect(bulkRetired.retiredCount).toBe(2);
    expect(bulkRetired.items.every((r) => r.item.poolStatus === "retired")).toBe(true);
    expect(bulkRetired.items.every((r) => r.item.note === "Hủy cả lô do đối tác cấp lại dải mới")).toBe(true);

    // Retired keys can immediately be re-imported cleanly (`BR-3.1.2`)
    const rePreview = await keyPoolService.previewSmartPaste({
      productId: PRODUCT_ENJICAD,
      version: "2027",
      rawText: "BULK-KEY-0001\nBULK-KEY-0002",
    });
    expect(rePreview.validCount).toBe(2);
  });
});
