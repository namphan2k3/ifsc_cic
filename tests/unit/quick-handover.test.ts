import { beforeEach, describe, expect, it } from "vitest";
import {
  getCustomerContactRepository,
  getCustomerRepository,
  getContractRepository,
  getKeyPoolRepository,
  resetRepositoriesForTest,
} from "@/lib/repo-factory";
import { quickHandoverService } from "@/features/quick-handover/service";
import { customerContactsService } from "@/features/customer-contacts/service";

const CUST_BINH_THUAN = "33333333-3333-4333-8333-333333333303";
const CONTRACT_BT = "55555555-5555-4555-8555-555555555503"; // HĐ-2026/095-CIC-PM (0/5 SketchUp 2026)
const CONTRACT_ITEM_BT = "55555555-5555-4555-8555-555555555603";
const CUST_TIEN_GIANG = "33333333-3333-4333-8333-333333333301";
const CONTRACT_TG = "55555555-5555-4555-8555-555555555501";
const CONTRACT_ITEM_TG_SKP = "55555555-5555-4555-8555-555555555604"; // SketchUp 2/2
const PRODUCT_ENJICAD = "11111111-1111-4111-8111-111111111101";
const PRODUCT_SKETCHUP = "11111111-1111-4111-8111-111111111102";

describe("1-Click Smart Handover Wizard Service (Mốc 3.3)", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetRepositoriesForTest();
  });

  it("withdraws FIFO keys for existing customer + contract, preserves existing Portal password (BR-3.3.2), and issues BBBG-CIC", async () => {
    // Capture passwordHash BEFORE quick handover
    const beforeCandidates = await getCustomerContactRepository().findLoginCandidatesByEmail(
      "it.group@evnspc.vn",
    );
    const beforeHash = beforeCandidates[0]?.passwordHash;
    expect(beforeHash).toBeTruthy();

    const poolBefore = await getKeyPoolRepository().findAll({
      productId: PRODUCT_SKETCHUP,
      status: "in_stock",
    });

    const res = await quickHandoverService.execute(
      {
        customerMode: "existing",
        customerId: CUST_BINH_THUAN,
        contractMode: "existing",
        contractId: CONTRACT_BT,
        contractItemId: CONTRACT_ITEM_BT,
        productId: PRODUCT_SKETCHUP,
        version: "2026",
        sourceMode: "fifo_pool",
        quantity: 2,
        issuedAt: "2026-12-01",
        enablePortal: true,
        portalContactEmail: "it.group@evnspc.vn",
        issueHandoverDoc: true,
        keyDisplayMode: "masked",
        sendNotificationEmail: true,
      },
      "Phạm Quốc Hưng",
    );

    expect(res.customerCreated).toBe(false);
    expect(res.contractCreated).toBe(false);
    expect(res.issuedKeys).toHaveLength(2);
    expect(res.contract.totalIssued).toBe(2);
    expect(res.contract.totalQuantity).toBe(5);
    expect(res.contract.contract.docsCount).toBe(1);

    // FIFO stock decreased by 2
    const poolAfter = await getKeyPoolRepository().findAll({
      productId: PRODUCT_SKETCHUP,
      status: "in_stock",
    });
    expect(poolAfter.length).toBe(poolBefore.length - 2);

    // Zero Password Disruption (`BR-3.3.2`)
    expect(res.portalAction).toBe("preserved_existing");
    expect(res.portalPasswordPreserved).toBe(true);
    const afterCandidates = await getCustomerContactRepository().findLoginCandidatesByEmail(
      "it.group@evnspc.vn",
    );
    expect(afterCandidates[0]?.passwordHash).toBe(beforeHash);

    // Handover doc BBBG-CIC issued with masked keys
    expect(res.handoverDoc).not.toBeNull();
    expect(res.handoverDoc?.doc.docType).toBe("handover_minute");
    expect(res.handoverDoc?.doc.keyDisplayMode).toBe("masked");
    expect(res.handoverDoc?.doc.licenseKeyIds).toHaveLength(2);
    expect(res.handoverDoc?.doc.itemsSnapshot[0]?.keyDisplay).toContain("••••");

    // Post-commit email queued as additional_handover
    expect(res.emailQueue.queued).toBe(true);
    expect(res.emailQueue.templateType).toBe("additional_handover");
  });

  it("creates inline Customer + Contract with auto-generated contract_item (BR-3.3.4), Smart Paste keys, new Portal account & full-key BBBG-CIC", async () => {
    const res = await quickHandoverService.execute(
      {
        customerMode: "new",
        newCustomer: {
          entityType: "enterprise",
          taxCode: "0109988776",
          companyName: "CÔNG TY CỔ PHẦN TƯ VẤN THIẾT KẾ XÂY DỰNG 99",
          address: "Số 88 Láng Hạ, Đống Đa, Hà Nội",
          province: "Hà Nội",
          representativeName: "Nguyễn Minh Quang",
          representativeTitle: "Giám đốc",
          saleOwnerName: "Lê Minh Tuấn",
          saleOwnerEmail: "tuan.lm@cic.com.vn",
        },
        contractMode: "new",
        newContract: {
          contractCode: "hđ-2026/301-cic-pm",
          signedDate: "2026-12-01",
        },
        productId: PRODUCT_SKETCHUP,
        sourceMode: "manual_paste",
        rawText: '\u200B"SKP-2026-QH-9901"\nSKP-2026-QH-9902\u00A0',
        issuedAt: "2026-12-01",
        enablePortal: true,
        portalContactEmail: "it@tvxd99.vn",
        portalContactName: "Đỗ Văn Hùng",
        portalContactPhone: "0911 222 333",
        issueHandoverDoc: true,
        keyDisplayMode: "full",
        sendNotificationEmail: true,
      },
      "Phạm Quốc Hưng",
    );

    expect(res.customerCreated).toBe(true);
    expect(res.contractCreated).toBe(true);
    expect(res.contract.contract.contractCode).toBe("HĐ-2026/301-CIC-PM");
    expect(res.contract.contract.items).toHaveLength(1);
    expect(res.contract.contract.items[0]?.quantity).toBe(2);
    expect(res.contract.contract.items[0]?.issuedCount).toBe(2);

    // Fixed 12-month expiry auto-computed (`BD-11`)
    expect(res.issuedKeys).toHaveLength(2);
    expect(res.issuedKeys[0]?.key.keyCode).toBe("SKP-2026-QH-9901");
    expect(res.issuedKeys[0]?.key.expiredAt).toBe("2027-12-01T00:00:00.000Z");

    // New Portal account created + welcome email queued
    expect(res.portalAction).toBe("created_new");
    expect(res.portalPasswordPreserved).toBe(false);
    expect(res.portalActivationPreviewToken).toBeTruthy();
    expect(res.emailQueue.templateType).toBe("welcome_handover");

    // Full key display on BBBG-CIC
    expect(res.handoverDoc?.doc.keyDisplayMode).toBe("full");
    expect(res.handoverDoc?.doc.itemsSnapshot[0]?.keyDisplay).toContain(
      "SKP-2026-QH-9901",
    );
  });

  it("enforces pre-flight atomicity (no orphan customer/contract on FIFO stock shortage) and BD-02 over-issuance note", async () => {
    const customersBefore = (await getCustomerRepository().findAll()).length;
    const contractsBefore = (await getContractRepository().findAll()).length;

    // Request 50 FIFO keys -> must fail in pre-flight WITHOUT creating new customer or contract!
    await expect(
      quickHandoverService.execute(
        {
          customerMode: "new",
          newCustomer: {
            entityType: "enterprise",
            taxCode: "0105544332",
            companyName: "CÔNG TY THỬ NGHIỆM ATOMIC",
          },
          contractMode: "new",
          newContract: {
            contractCode: "HĐ-2026/FAIL-ATOMIC",
          },
          productId: PRODUCT_ENJICAD,
          version: "2025",
          sourceMode: "fifo_pool",
          quantity: 50,
          enablePortal: false,
          issueHandoverDoc: false,
        },
        "Phạm Quốc Hưng",
      ),
    ).rejects.toThrow(/Kho chỉ còn/);

    expect((await getCustomerRepository().findAll()).length).toBe(customersBefore);
    expect((await getContractRepository().findAll()).length).toBe(contractsBefore);

    // Over-issuance on SketchUp (already 2/2) requires adminNote (`BD-02`)
    await expect(
      quickHandoverService.execute(
        {
          customerMode: "existing",
          customerId: CUST_TIEN_GIANG,
          contractMode: "existing",
          contractId: CONTRACT_TG,
          contractItemId: CONTRACT_ITEM_TG_SKP,
          productId: PRODUCT_SKETCHUP,
          sourceMode: "fifo_pool",
          quantity: 1,
          enablePortal: false,
          issueHandoverDoc: false,
        },
        "Phạm Quốc Hưng",
      ),
    ).rejects.toThrow(/vượt mức mua/);
  });

  it("reactivates a locked existing Portal account without overwriting its passwordHash (BR-3.3.2)", async () => {
    // Lock PC Bình Thuận contact temporarily
    await customerContactsService.updatePortalAccount(
      "44444444-4444-4444-8444-444444444404",
      { canLogin: false, isActive: false },
    );

    const res = await quickHandoverService.execute(
      {
        customerMode: "existing",
        customerId: CUST_BINH_THUAN,
        contractMode: "existing",
        contractId: CONTRACT_BT,
        contractItemId: CONTRACT_ITEM_BT,
        productId: PRODUCT_SKETCHUP,
        version: "2026",
        sourceMode: "fifo_pool",
        quantity: 1,
        enablePortal: true,
        portalContactEmail: "it.group@evnspc.vn",
        issueHandoverDoc: false,
      },
      "Phạm Quốc Hưng",
    );

    expect(res.portalAction).toBe("reactivated_existing");
    expect(res.portalPasswordPreserved).toBe(true);
    expect(res.portalContact?.canLogin).toBe(true);
    expect(res.portalContact?.isActive).toBe(true);
  });
});
