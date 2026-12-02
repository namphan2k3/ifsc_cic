import { beforeEach, describe, expect, it } from "vitest";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { portalInternalKeysService } from "@/features/portal-internal-keys/service";

const CUST_TG = "33333333-3333-4333-8333-333333333301";
const CUST_BQLDA = "33333333-3333-4333-8333-333333333302";
const CIC_KEY_TG = "66666666-6666-4666-8666-666666666602"; // isCicProvided: true
const INTERNAL_KEY_TG_MAK = "66666666-6666-4666-8666-666666666609"; // M365-MAK-EVN-2026-SHARED on PC-HC-02

describe("Portal Internal Keys: Volume/MAK Soft-Dup, CIC Write Guard & Excel Import (Mốc 4.4)", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetRepositoriesForTest();
  });

  it("supports Volume Key / MAK across different PCs cleanly and warns softly on duplicate (keyCode, pcName) (BR-4.4.1)", async () => {
    const initial = await portalInternalKeysService.listInternalKeys(CUST_TG);
    expect(initial.items.length).toBeGreaterThanOrEqual(3);
    expect(initial.quotaLimit).toBe(3000);

    // Same Volume Key on a DIFFERENT PC -> allowed with NO soft duplicate warning
    const diffPc = await portalInternalKeysService.createInternalKey(
      CUST_TG,
      {
        customProductName: "Microsoft 365 Business Standard",
        customVendorName: "Microsoft Corp.",
        keyCode: "M365-MAK-EVN-2026-SHARED",
        pcName: "PC-HC-09",
        macAddress: "11:22:33:44:55:66",
        endUserName: "Trần Thanh Tùng",
        department: "Phòng Hành chính",
      },
      "Phạm Hoàng Nam",
    );
    expect(diffPc.softDuplicateWarning).toBeNull();
    expect(diffPc.item.hasSoftDuplicateWarning).toBe(false);
    expect(diffPc.item.macAddress).toBe("11-22-33-44-55-66");
    expect(diffPc.item.usageStatus).toBe("in_use");

    // Same Volume Key on the EXACT SAME PC (`PC-HC-02`) -> still allowed, WITH soft warning!
    const samePc = await portalInternalKeysService.createInternalKey(
      CUST_TG,
      {
        customProductName: "Microsoft 365 Business Standard",
        keyCode: "m365-mak-evn-2026-shared",
        pcName: "pc-hc-02",
        endUserName: "Lê Thị Lan",
      },
      "Phạm Hoàng Nam",
    );
    expect(samePc.softDuplicateWarning).toContain("Volume Key / MAK");
    expect(samePc.item.hasSoftDuplicateWarning).toBe(true);

    // 2-way auto-revert to unused when clearing machine & user fields
    const cleared = await portalInternalKeysService.updateInternalKey(
      diffPc.item.id,
      CUST_TG,
      { pcName: null, macAddress: null, endUserName: null },
      "Phạm Hoàng Nam",
    );
    expect(cleared.item.usageStatus).toBe("unused");
  });

  it("blocks any update or deletion on CIC-provided keys and cross-tenant internal keys (BR-4.4.2)", async () => {
    await expect(
      portalInternalKeysService.updateInternalKey(
        CIC_KEY_TG,
        CUST_TG,
        { customProductName: "Hacked CIC Key" },
        "Phạm Hoàng Nam",
      ),
    ).rejects.toThrow(/bản quyền do CIC cấp/);

    await expect(
      portalInternalKeysService.deleteInternalKey(CIC_KEY_TG, CUST_TG),
    ).rejects.toThrow(/cấm xóa bản quyền do CIC/);

    // Cross-tenant isolation
    await expect(
      portalInternalKeysService.deleteInternalKey(INTERNAL_KEY_TG_MAK, CUST_BQLDA),
    ).rejects.toThrow(/Không tìm thấy/);

    // Own internal key CAN be deleted
    await portalInternalKeysService.deleteInternalKey(INTERNAL_KEY_TG_MAK, CUST_TG);
    const after = await portalInternalKeysService.listInternalKeys(CUST_TG);
    expect(after.items.some((i) => i.id === INTERNAL_KEY_TG_MAK)).toBe(false);
  });

  it("previews and commits 2-step Excel/CSV import with soft-duplicate tagging and invalid row skipping", async () => {
    const tsv = [
      "Tên phần mềm\tNhà cung cấp\tMã Key\tNgày hết hạn\tTên máy PC\tNgười dùng",
      "Foxit PDF Editor\tFoxit\tFOXIT-2026-001\t2027-05-01\tPC-TC-01\tNguyễn An",
      "Microsoft 365\tMicrosoft\tM365-MAK-EVN-2026-SHARED\t2027-06-01\tPC-HC-02\tLê Lan",
      "\tMissing Name\tBAD-KEY\t\t\t",
    ].join("\n");

    const preview = await portalInternalKeysService.previewImport(CUST_TG, {
      rawText: tsv,
    });
    expect(preview.totalRows).toBe(3);
    expect(preview.validCount).toBe(2);
    expect(preview.softDuplicateCount).toBe(1);
    expect(preview.invalidCount).toBe(1);
    expect(preview.exceedsQuota).toBe(false);

    const committed = await portalInternalKeysService.commitImport(
      CUST_TG,
      { rawText: tsv },
      "Phạm Hoàng Nam",
    );
    expect(committed.createdCount).toBe(2);
    expect(committed.skippedCount).toBe(1);
    expect(committed.items.some((i) => i.keyCode === "FOXIT-2026-001")).toBe(true);
  });
});
