import { describe, it, expect, beforeEach } from "vitest";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { resetMockContactsStoreForTest } from "@/features/customer-contacts/mock.repo";
import { resetMockCustomersStoreForTest } from "@/features/customers/mock.repo";
import { customerContactsService } from "@/features/customer-contacts/service";

describe("Portal Accounts Admin Management, Multi-company Sync & Partial Lock (Mốc 2.4)", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetMockCustomersStoreForTest();
    resetMockContactsStoreForTest();
    resetRepositoriesForTest();
  });

  it("creates passwordless OTP-ready account, rejects duplicate (customerId, email), and strips secrets", async () => {
    const created = await customerContactsService.createPortalAccount({
      customerId: "33333333-3333-4333-8333-333333333301",
      fullName: "Nguyễn Hữu Trí",
      email: "tri.nh@pctiengiang.vn",
      canLogin: true,
      isActive: true,
    });
    expect(created.contact.email).toBe("tri.nh@pctiengiang.vn");
    expect("passwordHash" in created.contact).toBe(false);

    await expect(
      customerContactsService.createPortalAccount({
        customerId: "33333333-3333-4333-8333-333333333301",
        fullName: "Trùng Email Cùng Công Ty",
        email: "TRI.NH@pctiengiang.vn",
      }),
    ).rejects.toThrow(/đã tồn tại/);
  });

  it("supports multi-company email, syncs password across companies (BD-07), and handles partial lock (BR-2.4.4)", async () => {
    const listBefore = await customerContactsService.listPortalAccounts();
    const multiAccounts = listBefore.filter(
      (a) => a.contact.email === "it.group@evnspc.vn",
    );
    expect(multiAccounts.length).toBeGreaterThanOrEqual(2);
    expect(multiAccounts[0]?.linkedCompanyCount).toBeGreaterThanOrEqual(2);

    // Sync password across all rows sharing email (BD-07)
    const first = multiAccounts[0]!;
    const second = multiAccounts[1]!;
    await customerContactsService.updatePortalAccount(first.contact.id, {
      newPassword: "SyncedNewPassword@2026",
    });

    // Lock Company A only (partial lock); Company B must still log in cleanly with synced password!
    await customerContactsService.updatePortalAccount(first.contact.id, {
      isActive: false,
    });

    const loginRes = await customerContactsService.authenticateByPassword({
      identifier: "it.group@evnspc.vn",
      password: "SyncedNewPassword@2026",
    });
    expect(loginRes.status).toBe("authenticated");
    if (loginRes.status === "authenticated") {
      expect(loginRes.contact.customerId).toBe(second.contact.customerId);
    }
  });
});
