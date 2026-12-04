import fs from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { closeDbPool, withDbTransaction } from "@/lib/db/pool";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { hashPassword, sha256Hex, verifyPassword } from "@/lib/auth/password";
import { DbAdminUserRepository } from "@/features/admin-users/db.repo";
import { DbCatalogRepository } from "@/features/catalogs/db.repo";
import { DbProductRepository } from "@/features/products/db.repo";
import { DbCustomerRepository } from "@/features/customers/db.repo";
import { DbCustomerContactRepository } from "@/features/customer-contacts/db.repo";
import { DbSystemSettingRepository } from "@/features/system-settings/db.repo";
import { systemSettingsService } from "@/features/system-settings/service";

class TestRollbackSentinel extends Error {
  constructor() {
    super("TEST_ROLLBACK_CLEANUP");
  }
}

function loadDatabaseUrlFromEnvLocal(): string | undefined {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return undefined;
  for (const rawLine of fs.readFileSync(envPath, "utf-8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key === "DATABASE_URL") return value;
  }
  return undefined;
}

async function runInRolledBackDbTest(fn: () => Promise<void>): Promise<void> {
  const dbUrl = loadDatabaseUrlFromEnvLocal();
  expect(dbUrl).toBeTruthy();

  const prevUrl = process.env.DATABASE_URL;
  const prevSource = process.env.DATA_SOURCE;
  process.env.DATABASE_URL = dbUrl;
  process.env.DATA_SOURCE = "db";
  resetRepositoriesForTest();

  try {
    await expect(
      withDbTransaction(async () => {
        await fn();
        throw new TestRollbackSentinel();
      }),
    ).rejects.toBeInstanceOf(TestRollbackSentinel);
  } finally {
    resetRepositoriesForTest();
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
    if (prevSource === undefined) delete process.env.DATA_SOURCE;
    else process.env.DATA_SOURCE = prevSource;
  }
}

describe("Phase 5.4B Wave 2 — 6 Core PostgreSQL Repositories (Live Supabase Cloud)", () => {
  const liveIt = process.env.RUN_LIVE_DB_TEST === "true" ? it : it.skip;

  afterAll(async () => {
    await closeDbPool();
  });

  liveIt(
    "tests DbAdminUserRepository CRUD, auth lookup, password strip, and touchLastLogin",
    async () => {
      await runInRolledBackDbTest(async () => {
        const repo = new DbAdminUserRepository();
        const seeded = await repo.findAll();
        expect(seeded.length).toBeGreaterThanOrEqual(3);

        const adminAuth = await repo.findAuthByIdentifier("ADMIN");
        expect(adminAuth?.user.username).toBe("admin");
        expect(await verifyPassword("CicAdmin@2026", adminAuth?.passwordHash)).toBe(true);
        expect("passwordHash" in (adminAuth?.user ?? {})).toBe(false);

        const created = await repo.create({
          username: "wave2.test.user",
          email: "wave2.test@cic.com.vn",
          fullName: "Wave 2 Tester",
          passwordHash: await hashPassword("Wave2Secret@2026"),
          role: "license_operator",
          unitCode: "QA Unit",
          isActive: true,
        });
        expect(created.username).toBe("wave2.test.user");
        expect("passwordHash" in created).toBe(false);

        const updated = await repo.update(created.id, {
          fullName: "Wave 2 Tester Updated",
          isActive: false,
        });
        expect(updated?.fullName).toBe("Wave 2 Tester Updated");
        expect(updated?.isActive).toBe(false);

        await repo.touchLastLogin(created.id);
        const reloaded = await repo.findById(created.id);
        expect(reloaded?.lastLoginAt).not.toBeNull();
      });
    },
    20_000,
  );

  liveIt(
    "tests DbCatalogRepository and DbProductRepository filters, lookup, create & update",
    async () => {
      await runInRolledBackDbTest(async () => {
        const catalogRepo = new DbCatalogRepository();
        const vendors = await catalogRepo.findAll({ catalogType: "vendor", status: "active" });
        expect(vendors.length).toBeGreaterThanOrEqual(2);

        const createdCat = await catalogRepo.create({
          catalogType: "vendor",
          code: "WAVE2-VENDOR",
          name: "Wave 2 Vendor",
          metaJson: { note: "test meta" },
          sortOrder: 99,
          isActive: true,
        });
        const byCode = await catalogRepo.findByTypeAndCode("vendor", "wave2-vendor");
        expect(byCode?.id).toBe(createdCat.id);

        const updatedCat = await catalogRepo.update(createdCat.id, {
          name: "Wave 2 Vendor Renamed",
          isActive: false,
        });
        expect(updatedCat.name).toBe("Wave 2 Vendor Renamed");
        expect(updatedCat.isActive).toBe(false);

        const productRepo = new DbProductRepository();
        const erpProduct = await productRepo.findByCode("enjicad-pro-std-perp");
        expect(erpProduct?.dataOrigin).toBe("erp_sync");
        expect(erpProduct?.expiryMode).toBe("perpetual");

        const createdProd = await productRepo.create({
          code: "WAVE2-PROD-1Y",
          name: "Wave 2 Test CAD 12M",
          vendorName: "CIC",
          categoryName: "CAD",
          version: "2027",
          licenseModel: "standalone",
          deliveryMethod: "Online Key",
          expiryMode: "fixed_months",
          defaultDurationMonths: 12,
          unitLabel: "Bộ",
          installerUrl: "https://download.cic.com.vn/test.exe",
          guideUrl: null,
          deactivationNote: null,
          status: "active",
          dataOrigin: "manual",
          erpProductId: null,
          note: null,
        });
        expect(createdProd.defaultDurationMonths).toBe(12);

        const switchedPerp = await productRepo.update(createdProd.id, {
          expiryMode: "perpetual",
          status: "inactive",
        });
        expect(switchedPerp.expiryMode).toBe("perpetual");
        expect(switchedPerp.defaultDurationMonths).toBeNull();
        expect(switchedPerp.status).toBe("inactive");
      });
    },
    20_000,
  );

  liveIt(
    "tests DbCustomerRepository & DbCustomerContactRepository (multi-company sync BD-07, atomic 5-strike OTP wipe, reset token)",
    async () => {
      await runInRolledBackDbTest(async () => {
        const customerRepo = new DbCustomerRepository();
        const erpBranch = await customerRepo.findByTaxCode("0100101072-012");
        expect(erpBranch?.companyName).toContain("HÓA CHẤT MỎ NAM TRUNG BỘ");

        const custA = await customerRepo.create({
          taxCode: "0199887766",
          entityType: "enterprise",
          companyName: "Công ty Test Wave 2 A",
          shortName: "Wave2A",
          companyRole: "customer",
          province: "Hà Nội",
          address: "37 Lê Đại Hành",
          representativeName: "Nguyễn A",
          representativeTitle: "Giám đốc",
          phone: "0241234567",
          email: "a@wave2.test",
          website: null,
          leadUnit: "DCS",
          saleOwnerName: "Sale A",
          saleOwnerEmail: "sale.a@cic.com.vn",
          note: null,
        });
        const custB = await customerRepo.create({
          taxCode: "0199887766-001",
          entityType: "enterprise",
          companyName: "Chi nhánh Test Wave 2 B",
          shortName: "Wave2B",
          companyRole: "customer",
          province: "Đà Nẵng",
          address: null,
          representativeName: null,
          representativeTitle: null,
          phone: null,
          email: null,
          website: null,
          leadUnit: "DCS",
          saleOwnerName: "Sale A",
          saleOwnerEmail: "sale.a@cic.com.vn",
          note: null,
        });

        const updatedCustA = await customerRepo.update(custA.id, {
          province: "TP. Hồ Chí Minh",
        });
        expect(updatedCustA.province).toBe("TP. Hồ Chí Minh");

        const contactRepo = new DbCustomerContactRepository();
        const sharedEmail = "multi.wave2@corp.test";
        const cA = await contactRepo.create(
          {
            customerId: custA.id,
            fullName: "IT Group Wave2",
            position: "Trưởng ban CNTT",
            email: sharedEmail,
            phone: null,
            username: "wave2.multi",
            canLogin: true,
            isActive: true,
            note: null,
          },
          null,
        );
        const cB = await contactRepo.create(
          {
            customerId: custB.id,
            fullName: "IT Group Wave2",
            position: "Trưởng ban CNTT",
            email: sharedEmail,
            phone: null,
            username: null,
            canLogin: true,
            isActive: true,
            note: null,
          },
          null,
        );

        // Multi-company login candidates & BD-07 password sync across both companies
        const newHash = await hashPassword("SyncedPass@2026");
        await contactRepo.saveResetToken(
          cA.id,
          sha256Hex("raw-reset-token"),
          new Date(Date.now() + 600_000).toISOString(),
        );
        const byReset = await contactRepo.findByResetTokenHash(sha256Hex("raw-reset-token"));
        expect(byReset?.contact.id).toBe(cA.id);

        await contactRepo.consumeResetTokenAndSetPassword(cA.id, newHash);
        const candidates = await contactRepo.findLoginCandidatesByEmail(sharedEmail);
        expect(candidates).toHaveLength(2);
        expect(candidates.every((rec) => rec.passwordHash === newHash)).toBe(true);
        expect(candidates.every((rec) => rec.resetTokenHash === null)).toBe(true);
        expect(cB.customerId).toBe(custB.id);

        // Atomic 5-strike OTP wipe
        await contactRepo.saveOtpChallengeByEmail(
          sharedEmail,
          sha256Hex("123456"),
          new Date(Date.now() + 300_000).toISOString(),
          new Date(Date.now() + 60_000).toISOString(),
        );
        for (let attempt = 1; attempt <= 4; attempt += 1) {
          expect(await contactRepo.incrementOtpAttemptsByEmail(sharedEmail)).toBe(attempt);
          const mid = await contactRepo.findLoginCandidatesByEmail(sharedEmail);
          expect(mid[0]?.otpCodeHash).toBe(sha256Hex("123456"));
        }
        expect(await contactRepo.incrementOtpAttemptsByEmail(sharedEmail)).toBe(5);
        const locked = await contactRepo.findLoginCandidatesByEmail(sharedEmail);
        expect(locked[0]?.otpCodeHash).toBeNull();
        expect(locked[0]?.otpExpiresAt).toBeNull();

        await contactRepo.clearOtpByEmail(sharedEmail);
        await contactRepo.touchLastLogin(cA.id);
        expect((await contactRepo.findById(cA.id))?.lastLoginAt).not.toBeNull();
      });
    },
    20_000,
  );

  liveIt(
    "tests DbSystemSettingRepository & systemSettingsService AES-256-GCM secret preservation on Supabase Cloud",
    async () => {
      await runInRolledBackDbTest(async () => {
        const repo = new DbSystemSettingRepository();
        const all = await repo.findAll();
        expect(all.length).toBeGreaterThanOrEqual(3);

        const saved = await systemSettingsService.updateVendorApiConfig(
          {
            enabled: true,
            mode: "sandbox",
            baseUrl: "https://vendor-wave2.example.com",
            accessKeyId: "AKID-WAVE2-9988",
            accessKeySecret: "SECRET-WAVE2-7766",
          },
          "Wave 2 QA",
        );
        expect(saved.enabled).toBe(true);
        expect(saved.accessKeyIdMasked).toBe("••••9988");
        expect(saved.accessKeySecretMasked).toBe("••••7766");

        // Re-save with masked placeholders -> originals MUST remain intact in PostgreSQL
        await systemSettingsService.updateVendorApiConfig(
          {
            enabled: true,
            mode: "sandbox",
            baseUrl: "https://vendor-wave2.example.com",
            accessKeyId: "••••9988",
            accessKeySecret: "",
          },
          "Wave 2 QA",
        );
        const runtime = await systemSettingsService.getRuntimeVendorApiAdapterConfig();
        expect(runtime.adapterConfig.accessKeyId).toBe("AKID-WAVE2-9988");
        expect(runtime.adapterConfig.accessKeySecret).toBe("SECRET-WAVE2-7766");
      });
    },
    20_000,
  );
});
