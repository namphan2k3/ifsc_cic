import fs from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { closeDbPool, withDbTransaction } from "@/lib/db/pool";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { sha256Hex } from "@/lib/auth/password";
import { DbContractRepository } from "@/features/contracts/db.repo";
import { DbKeyPoolRepository } from "@/features/key-pool/db.repo";
import { DbLicenseKeyRepository } from "@/features/license-keys/db.repo";
import { DbHandoverDocumentRepository } from "@/features/handover-documents/db.repo";
import { DbSupportRequestRepository } from "@/features/support-requests/db.repo";
import { DuplicateActiveTicketError } from "@/features/support-requests/schema";
import { handoverDocumentsService } from "@/features/handover-documents/service";

const SEED_CUST_SOCOTEC = "eeeeeeee-2222-4222-8222-222222222201";
const SEED_PROD_ENJI_2027 = "eeeeeeee-1111-4111-8111-111111111101";
const SEED_CONTRACT_006 = "eeeeeeee-4444-4444-8444-444444444403";
const SEED_KEY_006_1 = "eeeeeeee-6666-4666-8666-666666666603";
const SEED_CUST_HCM_NTB = "eeeeeeee-2222-4222-8222-222222222203";

class TestRollbackSentinel extends Error {
  constructor() {
    super("WAVE3_TEST_ROLLBACK");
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

describe("Phase 5.4B Wave 3 — 5 Core Business PostgreSQL Repositories (Live Supabase Cloud)", () => {
  const liveIt = process.env.RUN_LIVE_DB_TEST === "true" ? it : it.skip;

  afterAll(async () => {
    await closeDbPool();
  });

  liveIt(
    "tests DbContractRepository, DbKeyPoolRepository (FOR UPDATE SKIP LOCKED FIFO), and Return-to-Pool (BD-10)",
    async () => {
      await runInRolledBackDbTest(async () => {
        const contractRepo = new DbContractRepository();
        const poolRepo = new DbKeyPoolRepository();
        const keyRepo = new DbLicenseKeyRepository();

        // Confirm ERP-mirrored seeded contract loads with hydrated items
        const erpContract = await contractRepo.findByCode("HĐ_006/TH_CIC_2026");
        expect(erpContract?.id).toBe(SEED_CONTRACT_006);
        expect(erpContract?.items[0]?.issuedCount).toBe(2);

        // Create a fresh contract with 1 item
        const createdContract = await contractRepo.create({
          contractCode: "HD-WAVE3-TEST-01",
          customerId: SEED_CUST_SOCOTEC,
          signedDate: "2026-12-04",
          contractStatus: "active",
          leadUnit: "Trung tâm DCS",
          saleOwnerName: "Phạm Thị Thu Hiền",
          saleOwnerEmail: "hien.ptt@cic.com.vn",
          note: "Wave 3 DB test",
          items: [
            {
              productId: SEED_PROD_ENJI_2027,
              productNameSnapshot: "Phần mềm enjiCAD Professional - Standalone (Vĩnh viễn)",
              vendorSupplier: "CIC",
              deliveryMethod: "Online Key",
              version: "2027-W3",
              licenseDurationLabel: "Vĩnh viễn",
              warrantyInfo: "12 tháng",
              quantity: 2,
            },
          ],
        });
        const itemId = createdContract.items[0]!.id;

        // Batch-insert 2 keys into key_pool and withdraw 1 via FOR UPDATE SKIP LOCKED
        const batch = await poolRepo.createBatch([
          {
            productId: SEED_PROD_ENJI_2027,
            keyCode: "ENJI-W3-FIFO-0001",
            version: "2027-W3",
            licenseTypeLabel: "Standalone",
            expiredAt: null,
            importedBy: "Wave 3 QA",
            note: "Batch 1",
          },
          {
            productId: SEED_PROD_ENJI_2027,
            keyCode: "ENJI-W3-FIFO-0002",
            version: "2027-W3",
            licenseTypeLabel: "Standalone",
            expiredAt: null,
            importedBy: "Wave 3 QA",
            note: "Batch 1",
          },
        ]);
        expect(batch).toHaveLength(2);

        const withdrawn = await poolRepo.withdrawFifo({
          productId: SEED_PROD_ENJI_2027,
          version: "2027-W3",
          licenseTypeLabel: "Standalone",
          quantity: 1,
        });
        expect(withdrawn).toHaveLength(1);
        expect(withdrawn[0]?.poolStatus).toBe("allocated");

        const [issuedKey] = await keyRepo.createBatch([
          {
            customerId: SEED_CUST_SOCOTEC,
            contractId: createdContract.id,
            contractItemId: itemId,
            isCicProvided: true,
            productId: SEED_PROD_ENJI_2027,
            keyCode: withdrawn[0]!.keyCode,
            deliveryMethod: "Online Key",
            licenseTypeLabel: "Standalone",
            version: "2027-W3",
            warrantyInfo: "12 tháng",
            vendorStatus: "initialized",
            issuedAt: "2026-12-04T00:00:00.000Z",
            expiredAt: null,
            saleOwnerEmail: "hien.ptt@cic.com.vn",
            adminNote: "FIFO test",
            updatedByActor: "Wave 3 QA",
          },
        ]);
        await poolRepo.markAllocated(withdrawn[0]!.id, issuedKey!.id);
        await contractRepo.adjustItemIssuedCount(createdContract.id, itemId, 1);

        const reloadedContract = await contractRepo.findById(createdContract.id);
        expect(reloadedContract?.items[0]?.issuedCount).toBe(1);

        // Revoke + return to pool (`BD-10`)
        const revoked = await keyRepo.revoke(issuedKey!.id, "Xuất nhầm hợp đồng", "Wave 3 QA");
        expect(revoked.vendorStatus).toBe("revoked");
        const returned = await poolRepo.returnToPoolByLicenseKeyId(issuedKey!.id);
        expect(returned?.poolStatus).toBe("in_stock");
        expect(returned?.allocatedLicenseKeyId).toBeNull();

        // Bulk update & bulk retire on in_stock keys (batch[1] + returned batch[0])
        const bulkUpdated = await poolRepo.bulkUpdateInStock(
          [batch[0]!.id, batch[1]!.id],
          { version: "2027-W3-BULK", note: "Cập nhật hàng loạt Wave 3" },
        );
        expect(bulkUpdated).toHaveLength(2);
        expect(bulkUpdated.every((r) => r.version === "2027-W3-BULK")).toBe(true);

        const bulkRetired = await poolRepo.bulkRetireInStock(
          [batch[0]!.id, batch[1]!.id],
          "Hủy cả lô test",
        );
        expect(bulkRetired).toHaveLength(2);
        expect(bulkRetired.every((r) => r.poolStatus === "retired")).toBe(true);
        expect(bulkRetired.every((r) => r.note === "Hủy cả lô test")).toBe(true);
      });
    },
    25_000,
  );

  liveIt(
    "tests DbLicenseKeyRepository One-Time Burn (/checkin), Portal BD-06, Internal Keys & BR-5.2.1 No-Null-Overwrite",
    async () => {
      await runInRolledBackDbTest(async () => {
        const keyRepo = new DbLicenseKeyRepository();
        const tokenHash = sha256Hex("wave3-one-time-token");
        const futureIso = new Date(Date.now() + 3_600_000).toISOString();
        const nowIso = new Date().toISOString();

        // 1. Self-Checkin One-Time Burn (`BR-4.3.3`)
        const setRes = await keyRepo.setCheckinTokenHash(
          SEED_KEY_006_1,
          SEED_CUST_HCM_NTB,
          tokenHash,
          futureIso,
          "IT Demo",
        );
        expect(setRes.replacedExisting).toBe(false);

        const activeFound = await keyRepo.findActiveByCheckinTokenHash(tokenHash, nowIso);
        expect(activeFound?.id).toBe(SEED_KEY_006_1);

        const burned = await keyRepo.consumeCheckinTokenAndUpdate(tokenHash, nowIso, {
          pcName: "HCM-NTB-NEW-PC",
          macAddress: "AA-BB-CC-DD-EE-FF",
          endUserName: "Kỹ sư Wave 3",
          endUserEmail: "ks.w3@hcm.example.com",
          endUserPhone: "0901112223",
          department: "Phòng Thiết kế",
        });
        expect(burned?.pcName).toBe("HCM-NTB-NEW-PC");
        expect(burned?.customerNote).toBeNull();
        expect(burned?.checkinTokenHash).toBeNull();

        // Second burn MUST return null (410 Gone)
        const secondBurn = await keyRepo.consumeCheckinTokenAndUpdate(tokenHash, nowIso, {
          pcName: "HACK-PC",
          macAddress: null,
          endUserName: "Attacker",
          endUserEmail: null,
          endUserPhone: null,
          department: null,
        });
        expect(secondBurn).toBeNull();

        // 2. Internal self-managed key CRUD & guard against deleting CIC key (`BR-4.4.2`)
        const [internalKey] = await keyRepo.createInternalKeysBatch(
          SEED_CUST_HCM_NTB,
          [
            {
              customProductName: "Adobe Acrobat Pro",
              customVendorName: "Adobe",
              customVendorContact: "support@adobe.example",
              keyCode: "ADOBE-INT-W3-01",
              version: "2026",
              licenseTypeLabel: "Named User",
              issuedAt: "2026-01-01T00:00:00.000Z",
              expiredAt: "2027-12-31T00:00:00.000Z",
              usageStatus: "in_use",
              pcName: "OFFICE-01",
              macAddress: null,
              endUserName: "Nhân viên A",
              endUserEmail: null,
              endUserPhone: null,
              department: "Hành chính",
              customerNote: "Mua ngoài CIC",
            },
          ],
          "IT Demo",
        );
        expect(internalKey?.isCicProvided).toBe(false);

        const updatedInternal = await keyRepo.updateInternalKey(
          internalKey!.id,
          SEED_CUST_HCM_NTB,
          { pcName: "OFFICE-02" },
          "IT Demo",
        );
        expect(updatedInternal.pcName).toBe("OFFICE-02");
        await keyRepo.deleteInternalKey(internalKey!.id, SEED_CUST_HCM_NTB);
        await expect(
          keyRepo.deleteInternalKey(SEED_KEY_006_1, SEED_CUST_HCM_NTB),
        ).rejects.toThrow();

        // 3. BR-5.2.1 No-Null-Overwrite on expiredAt
        const withExpiry = await keyRepo.updateAdminFields(
          SEED_KEY_006_1,
          { expiredAt: "2028-06-30T00:00:00.000Z" },
          "Admin",
        );
        expect(withExpiry.expiredAt).toContain("2028-06-30");

        const synced = await keyRepo.applyVendorSyncUpdate(SEED_KEY_006_1, {
          vendorStatus: "activated",
          expiredAt: null,
          lastCheckedAt: nowIso,
        });
        expect(synced.expiredAt).toContain("2028-06-30");
      });
    },
    25_000,
  );

  liveIt(
    "tests DbHandoverDocumentRepository atomic NĐ30 numbering, live linkedIssuedDocs join, and DbSupportRequestRepository 409 duplicate guard",
    async () => {
      await runInRolledBackDbTest(async () => {
        const docRepo = new DbHandoverDocumentRepository();
        const keyRepo = new DbLicenseKeyRepository();
        const supportRepo = new DbSupportRequestRepository();

        // Issue a real BBBG-CIC via service against Supabase Cloud
        const createdDocItem = await handoverDocumentsService.createDocument(
          {
            docType: "handover_minute",
            customerId: SEED_CUST_HCM_NTB,
            contractId: SEED_CONTRACT_006,
            snapshotSource: "selected_keys",
            licenseKeyIds: [SEED_KEY_006_1],
            keyDisplayMode: "masked",
            issuePlace: "Hà Nội",
            issueDate: "2026-12-04",
            legalBases: [],
            senderRepName: "Nguyễn Hoàng Hà",
            senderRepTitle: "Giám đốc Trung tâm",
            senderAuthNote: null,
            receiverRepName: "Đại diện Hóa chất mỏ NTB",
            receiverRepTitle: "Giám đốc",
            receiverItContact: "it.demo@hcm-namtrungbo.example.com",
            copiesCount: 4,
            bilingualMode: false,
            replacesDocId: null,
          },
          "Wave 3 QA",
        );
        expect(createdDocItem.doc.docNumber).toMatch(/^\d{2,}\/2026\/BBBG-CIC$/);
        expect(createdDocItem.doc.customerSnapshot.taxCode).toBe("0100101072-012");

        // Verify live linkedIssuedDocs join on DbLicenseKeyRepository
        const linkedKey = await keyRepo.findById(SEED_KEY_006_1);
        expect(linkedKey?.linkedIssuedDocs).toContain(createdDocItem.doc.docNumber);

        // Verify lookup by QR code & revoke
        const byQr = await docRepo.findByVerificationCode(
          createdDocItem.doc.verificationCode,
        );
        expect(byQr?.id).toBe(createdDocItem.doc.id);
        const revokedDoc = await docRepo.revoke(createdDocItem.doc.id, "Cập nhật đại diện ký");
        expect(revokedDoc.docStatus).toBe("revoked");
        expect(revokedDoc.revokedAt).not.toBeNull();

        // Support Requests: sequential YC-YYYY-XXXX + 409 duplicate active key ticket (`BR-4.4.3`)
        const ticket = await supportRepo.create({
          customerId: SEED_CUST_HCM_NTB,
          contactId: null,
          licenseKeyId: SEED_KEY_006_1,
          requestType: "deactivate_transfer",
          subject: "Yêu cầu đổi máy trạm kỹ sư Wave 3",
          description: "Cần nhả bản quyền từ máy cũ để cài sang máy mới.",
          oldPcInfo: "HCM-NTB-CAD-01",
          newPcInfo: "HCM-NTB-CAD-09",
        });
        expect(ticket.ticketCode).toMatch(/^YC-\d{4}-\d{4}$/);

        await expect(
          supportRepo.create({
            customerId: SEED_CUST_HCM_NTB,
            contactId: null,
            licenseKeyId: SEED_KEY_006_1,
            requestType: "deactivate_transfer",
            subject: "Trùng yêu cầu đổi máy",
            description: "Bị chặn 409 bởi uq_active_key_ticket",
            oldPcInfo: null,
            newPcInfo: null,
          }),
        ).rejects.toBeInstanceOf(DuplicateActiveTicketError);

        const resolved = await supportRepo.updateByAdmin(ticket.id, {
          status: "resolved",
          adminReply: "Đã hỗ trợ nhả bản quyền trên máy cũ.",
          handledBy: "Nguyễn Văn An",
          resolvedAt: new Date().toISOString(),
        });
        expect(resolved.status).toBe("resolved");

        const closed = await supportRepo.closeByPortal(ticket.id, SEED_CUST_HCM_NTB);
        expect(closed.status).toBe("closed");
      });
    },
    25_000,
  );
});
