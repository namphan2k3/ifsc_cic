import { beforeEach, describe, expect, it } from "vitest";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { normalizeMacAddress } from "@/lib/csv-utils";
import {
  computeEffectiveVendorStatus,
  formatLicenseValidityForDocument,
  resolvePortalLegalStatus,
} from "@/lib/license-status";
import { portalCicKeysService } from "@/features/portal-cic-keys/service";

const CUST_TG = "33333333-3333-4333-8333-333333333301";
const KEY_TG_UNUSED = "66666666-6666-4666-8666-666666666601"; // SKP-2026-STU-44B8-1002
const KEY_TG_REVOKED = "66666666-6666-4666-8666-666666666607"; // ENJI-2025-PRO-REVOKED-0099
const KEY_BQLDA = "66666666-6666-4666-8666-666666666604"; // PLX-2025-2D-77F0-2001

describe("Portal CIC Keys: Masking, Write Lock, Smart MAC & 2-Step Excel Import (Mốc 4.2)", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetRepositoriesForTest();
  });

  it("masks revoked key codes (BR-4.2.1), enforces Tenant Isolation (BD-06), and blocks editing revoked keys", async () => {
    const items = await portalCicKeysService.listPortalCicKeys(CUST_TG);
    const revoked = items.find((k) => k.id === KEY_TG_REVOKED);
    expect(revoked).toBeDefined();
    expect(revoked?.isRevokedLocked).toBe(true);
    expect(revoked?.keyCode).toContain("••••");
    expect(revoked?.keyCode).not.toBe("ENJI-2025-PRO-REVOKED-0099");

    // Cannot edit revoked key
    await expect(
      portalCicKeysService.updateAllocation(
        KEY_TG_REVOKED,
        CUST_TG,
        { pcName: "PC-TRY" },
        "Phạm Hoàng Nam",
      ),
    ).rejects.toThrow(/đã thu hồi/);

    // Cannot edit another tenant's key
    await expect(
      portalCicKeysService.updateAllocation(
        KEY_BQLDA,
        CUST_TG,
        { pcName: "PC-CROSS-TENANT" },
        "Phạm Hoàng Nam",
      ),
    ).rejects.toThrow(/Không tìm thấy/);
  });

  it("enforces Field-Level Write Lock, smart MAC formatting, auto-infers in_use, and clears machine info (BR-4.2.2)", async () => {
    expect(normalizeMacAddress("a4:5e:60:c1:9b:22")).toBe("A4-5E-60-C1-9B-22");
    expect(normalizeMacAddress("a45e.60c1.9b22")).toBe("A4-5E-60-C1-9B-22");
    expect(normalizeMacAddress("HOSTID-WIN-998811")).toBe("HOSTID-WIN-998811");

    const updated = await portalCicKeysService.updateAllocation(
      KEY_TG_UNUSED,
      CUST_TG,
      {
        // Forbidden CIC-owned fields must be ignored completely (`BD-06`)
        keyCode: "HACKED-KEY",
        vendorStatus: "activated",
        expiredAt: "2099-01-01T00:00:00.000Z",
        // Valid internal allocation fields
        pcName: "PC-DUAN-07",
        macAddress: "a4:5e:60:c1:9b:22",
        endUserName: "Vũ Đình Khoa",
        department: "Phòng Kế hoạch",
      },
      "Phạm Hoàng Nam",
    );

    expect(updated.keyCode).toBe("SKP-2026-STU-44B8-1002"); // Untouched!
    expect(updated.pcName).toBe("PC-DUAN-07");
    expect(updated.macAddress).toBe("A4-5E-60-C1-9B-22");
    expect(updated.usageStatus).toBe("in_use"); // Auto-inferred from unused!

    // Clear machine info via explicit null fields -> 2-way auto-infer reverts to `unused` (`BD-16`)
    const reverted = await portalCicKeysService.updateAllocation(
      KEY_TG_UNUSED,
      CUST_TG,
      {
        pcName: null,
        macAddress: null,
        endUserName: null,
      },
      "Phạm Hoàng Nam",
    );
    expect(reverted.usageStatus).toBe("unused");
    expect(reverted.pcName).toBeNull();
    expect(reverted.macAddress).toBeNull();
    expect(reverted.endUserName).toBeNull();

    // Verify `BD-16` anti-contradiction legal status & 3-mode document validity formatting
    expect(
      computeEffectiveVendorStatus(
        "initialized",
        "2027-11-26T00:00:00.000Z",
        new Date("2026-12-01T00:00:00.000Z"),
      ),
    ).toBe("activated");
    expect(resolvePortalLegalStatus("initialized")).toBe("valid");
    expect(resolvePortalLegalStatus("activated")).toBe("valid");
    expect(resolvePortalLegalStatus("expiring_soon")).toBe("expiring_soon");
    expect(resolvePortalLegalStatus("expired")).toBe("expired");
    expect(resolvePortalLegalStatus("revoked")).toBe("revoked");

    expect(
      formatLicenseValidityForDocument({
        expiryMode: "fixed_months",
        issuedAt: "2026-11-26T00:00:00.000Z",
        expiredAt: "2027-11-26T00:00:00.000Z",
      }),
    ).toBe("Từ 26/11/2026 đến 26/11/2027");
    expect(
      formatLicenseValidityForDocument({
        expiryMode: "vendor_api",
        defaultDurationMonths: 12,
        vendorStatus: "initialized",
        expiredAt: null,
      }),
    ).toBe("12 tháng kể từ ngày kích hoạt (Chờ kích hoạt)");
    expect(
      formatLicenseValidityForDocument({
        expiryMode: "perpetual",
        vendorStatus: "activated",
        expiredAt: null,
      }),
    ).toBe("Vĩnh viễn");
  });

  it("validates 2-step CSV/TSV Import Preview & Commit, unescapes formula quotes, ignores CIC columns, and enforces 2000-row cap (BR-4.2.3)", async () => {
    const csv = [
      'Mã Key,Phần mềm (Chỉ đọc),Tên máy PC,Địa chỉ MAC,Người dùng,SĐT người dùng,Phòng ban',
      '"skp-2026-stu-44b8-1002","HACKED PRODUCT","PC-IMPORT-01","001122334455","Lê Văn Long","\'+84903112233","Phòng Kỹ thuật"',
      '"SKP-2026-STU-44B8-1002","Dup","PC-DUP","","Dup User","",""',
      '"PLX-2025-2D-77F0-2001","Other Tenant","PC-OTHER","","Other","",""',
      '"ENJI-2025-PRO-REVOKED-0099","Revoked Key","PC-REV","","Rev","",""',
    ].join("\r\n");

    const preview = await portalCicKeysService.previewAllocationImport(CUST_TG, {
      rawText: csv,
    });
    expect(preview.totalRows).toBe(4);
    expect(preview.validCount).toBe(1);
    expect(preview.duplicateInFileCount).toBe(1);
    expect(preview.notFoundOrRevokedCount).toBe(2);

    const committed = await portalCicKeysService.commitAllocationImport(
      CUST_TG,
      { rawText: csv },
      "Phạm Hoàng Nam",
    );
    expect(committed.updatedCount).toBe(1);
    expect(committed.skippedCount).toBe(3);

    const row = committed.items[0]!;
    expect(row.productName).toContain("SketchUp Studio"); // CIC column untouched!
    expect(row.pcName).toBe("PC-IMPORT-01");
    expect(row.macAddress).toBe("00-11-22-33-44-55");
    expect(row.endUserPhone).toBe("+84903112233"); // Symmetrically unescaped!
    expect(row.usageStatus).toBe("in_use"); // Auto-inferred!

    // Hard 2,000-row cap
    const hugeLines = ["Mã Key,Tên máy PC"];
    for (let i = 0; i < 2001; i += 1) {
      hugeLines.push(`KEY-${i},PC-${i}`);
    }
    await expect(
      portalCicKeysService.previewAllocationImport(CUST_TG, {
        rawText: hugeLines.join("\n"),
      }),
    ).rejects.toThrow(/tối đa 2\.000 dòng/);
  });
});
