import { beforeEach, describe, expect, it } from "vitest";
import { getLicenseKeyRepository, resetRepositoriesForTest } from "@/lib/repo-factory";
import { CheckinTokenGoneError } from "@/features/self-checkin/schema";
import { selfCheckinService } from "@/features/self-checkin/service";
import { licenseKeysService } from "@/features/license-keys/service";

const CUST_TG = "33333333-3333-4333-8333-333333333301";
const KEY_TG_UNUSED = "66666666-6666-4666-8666-666666666601";
const KEY_TG_IN_USE = "66666666-6666-4666-8666-666666666602"; // Already has Trần Minh Anh + customerNote + email/phone
const KEY_TG_REVOKED = "66666666-6666-4666-8666-666666666607";
const KEY_BQLDA = "66666666-6666-4666-8666-666666666604";

function extractToken(checkinUrl: string): string {
  const parts = checkinUrl.split("/checkin/");
  return decodeURIComponent(parts[1] ?? "");
}

describe("Self-Checkin Link: Single/Batch, Zero-Leak, Full Overwrite & One-Time Burn (Mốc 4.3)", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetRepositoriesForTest();
  });

  it("generates single-key link, invalidates prior link on re-issue, and enforces Zero-Leak on public context (BR-4.3.1, BR-4.3.2)", async () => {
    const first = await selfCheckinService.generateSingleLink(
      KEY_TG_IN_USE,
      CUST_TG,
      "https://qlkh.cic.com.vn",
      "Phạm Hoàng Nam",
    );
    const token1 = extractToken(first.checkinUrl);
    expect(token1.length).toBeGreaterThanOrEqual(32);
    expect(first.replacedExistingLink).toBe(false);

    // Public context MUST NOT expose previous employee's name, email, phone, pcName, mac, or customerNote!
    const ctx1 = await selfCheckinService.getPublicContext(token1);
    expect(ctx1).not.toBeNull();
    expect(ctx1?.companyName).toBe("CÔNG TY ĐIỆN LỰC TIỀN GIANG");
    expect(ctx1?.keyCode).toBe("ENJI-2025-PRO-88A1-1001");
    expect(JSON.stringify(ctx1)).not.toContain("Trần Minh Anh");
    expect(JSON.stringify(ctx1)).not.toContain("anh.tm@pctiengiang.vn");
    expect(JSON.stringify(ctx1)).not.toContain("PC-KTS-04");

    // Re-issuing a new link MUST invalidate token1 immediately!
    const second = await selfCheckinService.generateSingleLink(
      KEY_TG_IN_USE,
      CUST_TG,
      "https://qlkh.cic.com.vn",
      "Phạm Hoàng Nam",
    );
    const token2 = extractToken(second.checkinUrl);
    expect(second.replacedExistingLink).toBe(true);
    expect(await selfCheckinService.getPublicContext(token1)).toBeNull();
    expect(await selfCheckinService.getPublicContext(token2)).not.toBeNull();
  });

  it("overwrites all 8 fields cleanly (NO COALESCE, clears old email/phone/MAC/customerNote) and burns token atomically (BR-4.3.3, Section 7 #3)", async () => {
    const link = await selfCheckinService.generateSingleLink(
      KEY_TG_IN_USE,
      CUST_TG,
      "https://qlkh.cic.com.vn",
      "Phạm Hoàng Nam",
    );
    const rawToken = extractToken(link.checkinUrl);

    // New engineer submits ONLY mandatory endUserName + pcName (leaves email, phone, MAC, department empty!)
    const done = await selfCheckinService.submitPublicCheckin(rawToken, {
      endUserName: "Kỹ sư Mới",
      pcName: "PC-NEW-88",
    });
    expect(done.pcName).toBe("PC-NEW-88");

    // Verify old employee's email, phone, MAC, department, AND customerNote are ALL wiped to null!
    const saved = await getLicenseKeyRepository().findById(KEY_TG_IN_USE);
    expect(saved?.usageStatus).toBe("in_use");
    expect(saved?.pcName).toBe("PC-NEW-88");
    expect(saved?.endUserName).toBe("Kỹ sư Mới");
    expect(saved?.macAddress).toBeNull();
    expect(saved?.endUserEmail).toBeNull();
    expect(saved?.endUserPhone).toBeNull();
    expect(saved?.department).toBeNull();
    expect(saved?.customerNote).toBeNull();
    expect(saved?.checkinTokenHash).toBeNull();
    expect(saved?.updatedByActor).toBe("self_checkin");

    // Second submit with same token MUST fail with 410 CheckinTokenGoneError (One-Time Burn!)
    await expect(
      selfCheckinService.submitPublicCheckin(rawToken, {
        endUserName: "Kẻ mạo danh",
        pcName: "PC-HACK",
      }),
    ).rejects.toBeInstanceOf(CheckinTokenGoneError);
  });

  it("generates distinct 1-key links in batch, supports IT revoke, and burns link when Admin revokes key", async () => {
    // Reject cross-tenant or revoked key in batch
    await expect(
      selfCheckinService.generateBatchLinks(
        { keyIds: [KEY_TG_UNUSED, KEY_BQLDA] },
        CUST_TG,
        "https://qlkh.cic.com.vn",
        "Phạm Hoàng Nam",
      ),
    ).rejects.toThrow(/không thuộc đơn vị/);

    await expect(
      selfCheckinService.generateBatchLinks(
        { keyIds: [KEY_TG_REVOKED] },
        CUST_TG,
        "https://qlkh.cic.com.vn",
        "Phạm Hoàng Nam",
      ),
    ).rejects.toThrow(/đã bị thu hồi/);

    // Batch 2 valid keys -> distinct tokens
    const batch = await selfCheckinService.generateBatchLinks(
      { keyIds: [KEY_TG_UNUSED, KEY_TG_IN_USE] },
      CUST_TG,
      "https://qlkh.cic.com.vn",
      "Phạm Hoàng Nam",
    );
    expect(batch.items).toHaveLength(2);
    expect(batch.replacedCount).toBe(1); // KEY_TG_UNUSED already had an active demo link in seed
    const tA = extractToken(batch.items[0]!.checkinUrl);
    const tB = extractToken(batch.items[1]!.checkinUrl);
    expect(tA).not.toBe(tB);

    // IT manually revokes link A
    await selfCheckinService.revokeLink(KEY_TG_UNUSED, CUST_TG, "Phạm Hoàng Nam");
    expect(await selfCheckinService.getPublicContext(tA)).toBeNull();

    // Admin revokes key B -> link B also dies immediately (`BR-3.2.5` + `BR-4.3.2`)
    await licenseKeysService.revokeCustomerKey(
      KEY_TG_IN_USE,
      { reason: "Thu hồi kiểm tra hủy link", returnToPool: false },
      "Phạm Quốc Hưng",
    );
    expect(await selfCheckinService.getPublicContext(tB)).toBeNull();
  });
});
