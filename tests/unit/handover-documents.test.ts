import { beforeEach, describe, expect, it } from "vitest";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { resetRateLimitsForTest, checkRateLimit } from "@/lib/rate-limit";
import { handoverDocumentsService } from "@/features/handover-documents/service";
import { buildNd30DocxBuffer } from "@/lib/nd30-docx";

const CUSTOMER_PC_TG = "33333333-3333-4333-8333-333333333301";
const CUSTOMER_PC_BT = "33333333-3333-4333-8333-333333333303";
const CONTRACT_TG = "55555555-5555-4555-8555-555555555501";
const CONTRACT_BT = "55555555-5555-4555-8555-555555555503";
const KEY_TG_1 = "66666666-6666-4666-8666-666666666601";
const KEY_TG_2 = "66666666-6666-4666-8666-666666666602";

describe("Handover Documents (Decree 30/2020/NĐ-CP) & Public QR Verification (Mốc 3.4)", () => {
  beforeEach(() => {
    resetRepositoriesForTest();
    resetRateLimitsForTest();
  });

  it("issues BBBG-CIC with atomic sequential numbering, masked key display, and exports valid .docx buffer", async () => {
    const created = await handoverDocumentsService.createDocument(
      {
        docType: "handover_minute",
        customerId: CUSTOMER_PC_TG,
        contractId: CONTRACT_TG,
        snapshotSource: "selected_keys",
        licenseKeyIds: [KEY_TG_1, KEY_TG_2],
        keyDisplayMode: "masked",
        issuePlace: "Hà Nội",
        issueDate: "2026-12-01",
        senderRepName: "Phạm Quốc Hưng",
        senderRepTitle: "Giám đốc Trung tâm Giải pháp Phần mềm",
        copiesCount: 4,
      },
      "Phạm Quốc Hưng",
    );

    // Seed already has 01/2026/BBBG-CIC -> new one MUST be 02/2026/BBBG-CIC
    expect(created.doc.docNumber).toBe("02/2026/BBBG-CIC");
    expect(created.doc.verificationCode).toMatch(/^CIC-2026-[A-Z0-9]{8}$/);
    expect(created.doc.itemsSnapshot).toHaveLength(2);
    expect(created.doc.itemsSnapshot[0]?.keyDisplay).toContain("••••");

    // Generate real Word .docx buffer (ZIP header magic bytes `PK`)
    const docxBuffer = await buildNd30DocxBuffer(
      created.doc,
      `https://qlkh.cic.com.vn/verify/${created.doc.verificationCode}`,
    );
    expect(docxBuffer.byteLength).toBeGreaterThan(2000);
    expect(docxBuffer.subarray(0, 2).toString("utf8")).toBe("PK");
  });

  it("allows GXN-CIC from contract_items before keys are issued and strictly forces summary_only (zero key leak)", async () => {
    const created = await handoverDocumentsService.createDocument(
      {
        docType: "usage_certificate",
        customerId: CUSTOMER_PC_BT,
        contractId: CONTRACT_BT,
        snapshotSource: "contract_items",
        licenseKeyIds: [],
        // Even if caller attempts to pass "full", service MUST coerce to "summary_only"
        keyDisplayMode: "full",
        issuePlace: "Hà Nội",
        issueDate: "2026-12-01",
        senderRepName: "Phạm Quốc Hưng",
        senderRepTitle: "Giám đốc Trung tâm Giải pháp Phần mềm",
      },
      "Phạm Quốc Hưng",
    );

    expect(created.doc.docNumber).toBe("03/2026/GXN-CIC");
    expect(created.doc.keyDisplayMode).toBe("summary_only");
    expect(created.doc.itemsSnapshot).toHaveLength(1);
    expect(created.doc.itemsSnapshot[0]?.quantity).toBe(5);
    expect(created.doc.itemsSnapshot[0]?.keyDisplay).toBeNull();
  });

  it("verifies public QR code with strict zero-secret whitelist and resolves replacement link on revoked docs", async () => {
    // 1. Valid issued doc (`01/2026/BBBG-CIC`)
    const valid = await handoverDocumentsService.verifyPublicByCode("CIC-2026-8F4K9M2P");
    expect(valid).not.toBeNull();
    expect(valid?.docStatus).toBe("issued");
    expect(valid?.validitySummary).toBeTruthy();

    // Ensure zero secret fields exist anywhere in serialized JSON
    const serialized = JSON.stringify(valid);
    expect(serialized).not.toContain("SKP-2026-STU-44B8-1002");
    expect(serialized).not.toContain("ENJI-2025-PRO-88A1-1001");
    expect(serialized).not.toContain("4C-ED-FB-92-10-AA");
    expect(serialized).not.toContain("revokedReason");

    // 2. Revoked doc (`01/2026/GXN-CIC`) -> NEVER leaks internal revokedReason, resolves replacement!
    const revoked = await handoverDocumentsService.verifyPublicByCode("CIC-2026-9X2L4W7K");
    expect(revoked).not.toBeNull();
    expect(revoked?.docStatus).toBe("revoked");
    expect(revoked?.replacementDocNumber).toBe("02/2026/GXN-CIC");
    expect(revoked?.replacementVerificationCode).toBe("CIC-2026-3N7P5Q9R");
    expect(JSON.stringify(revoked)).not.toContain("quyết định bổ nhiệm mới");
  });

  it("persists custom legalBases, senderAuthNote, and receiver overrides before issuing", async () => {
    const customBases = [
      "Căn cứ Quyết định số 99/QĐ-UBND ngày 15/11/2026 về phê duyệt kết quả lựa chọn nhà thầu;",
      "Căn cứ Hợp đồng kinh tế đã ký giữa hai bên.",
    ];
    const created = await handoverDocumentsService.createDocument(
      {
        docType: "handover_minute",
        customerId: CUSTOMER_PC_TG,
        contractId: CONTRACT_TG,
        snapshotSource: "selected_keys",
        licenseKeyIds: [KEY_TG_1],
        keyDisplayMode: "masked",
        issuePlace: "Mỹ Tho",
        issueDate: "2026-12-04",
        legalBases: customBases,
        senderRepName: "Nguyễn Hoàng Hà",
        senderRepTitle: "Tổng giám đốc",
        senderAuthNote: "Theo GUQ số 12/2026/UQ-CIC",
        receiverRepName: "Trần Văn Bình",
        receiverRepTitle: "Phó Giám đốc",
        receiverAddressOverride: "Số 99 Đường Hùng Vương, TP. Mỹ Tho",
        receiverPhoneOverride: "0273 999 888",
        copiesCount: 4,
      },
      "Phạm Quốc Hưng",
    );

    expect(created.doc.legalBasesJson).toEqual(customBases);
    expect(created.doc.senderAuthNote).toBe("Theo GUQ số 12/2026/UQ-CIC");
    expect(created.doc.receiverRepName).toBe("Trần Văn Bình");
    expect(created.doc.customerSnapshot.address).toBe("Số 99 Đường Hùng Vương, TP. Mỹ Tho");
    expect(created.doc.customerSnapshot.phone).toBe("0273 999 888");
  });

  it("enforces sliding-window IP rate limiting on public verification", () => {
    for (let i = 0; i < 3; i += 1) {
      expect(checkRateLimit("test-ip", 3, 60_000).allowed).toBe(true);
    }
    const blocked = checkRateLimit("test-ip", 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });
});
