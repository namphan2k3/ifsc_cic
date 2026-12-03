import { beforeEach, describe, expect, it } from "vitest";
import {
  getContractRepository,
  getKeyPoolRepository,
  getLicenseKeyRepository,
  resetRepositoriesForTest,
} from "@/lib/repo-factory";
import { addMonthsClampedDateOnly } from "@/lib/date-utils";
import { licenseKeysService } from "@/features/license-keys/service";

const CUSTOMER_PC_TG = "33333333-3333-4333-8333-333333333301";
const CUSTOMER_PC_BT = "33333333-3333-4333-8333-333333333303";
const CONTRACT_TG = "55555555-5555-4555-8555-555555555501";
const CONTRACT_ITEM_TG = "55555555-5555-4555-8555-555555555601"; // qty 3, issued 1 (ENJICAD v2025)
const CONTRACT_ITEM_TG_SKP = "55555555-5555-4555-8555-555555555604"; // qty 2, issued 2 (SKETCHUP 12M v2026)
const CONTRACT_BT = "55555555-5555-4555-8555-555555555503";
const CONTRACT_ITEM_BT = "55555555-5555-4555-8555-555555555603"; // qty 5, issued 0 (SKETCHUP 12M v2026)
const PRODUCT_ENJICAD = "11111111-1111-4111-8111-111111111101";
const PRODUCT_SKETCHUP = "11111111-1111-4111-8111-111111111102";
const PRODUCT_PLAXIS = "11111111-1111-4111-8111-111111111103";

describe("License Keys service & Mốc 3.2 business rules", () => {
  beforeEach(() => {
    resetRepositoriesForTest();
  });

  it("clamps end-of-month expiry dates accurately for fixed_months (BD-11 / BR-3.2.1)", () => {
    expect(addMonthsClampedDateOnly("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonthsClampedDateOnly("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonthsClampedDateOnly("2026-03-31", 1)).toBe("2026-04-30");
    expect(addMonthsClampedDateOnly("2026-11-26", 12)).toBe("2027-11-26");
  });

  it("supports direct Back-to-Back subscription assignment with clamped 12-month expiry AND FIFO perpetual withdrawal from key_pool (BR-3.2.1..3.2.3)", async () => {
    // 1. Back-to-Back direct assignment for subscription SketchUp 12M (no key_pool needed)
    const directIssued = await licenseKeysService.issueCustomerKeys(
      {
        sourceMode: "manual_paste",
        customerId: CUSTOMER_PC_BT,
        contractId: CONTRACT_BT,
        contractItemId: CONTRACT_ITEM_BT,
        productId: PRODUCT_SKETCHUP,
        version: "2026",
        rawText: "SKP-2026-DIRECT-0001",
        issuedAt: "2026-01-31",
        adminNote: "Cấp thẳng key thuê bao hãng gửi theo đơn",
      },
      "Phạm Quốc Hưng",
    );

    expect(directIssued).toHaveLength(1);
    expect(directIssued[0]?.key.keyCode).toBe("SKP-2026-DIRECT-0001");
    expect(directIssued[0]?.key.expiredAt?.slice(0, 10)).toBe("2027-01-31");

    // Contract item issuedCount incremented 0 -> 1
    const contract = await getContractRepository().findById(CONTRACT_BT);
    const item = contract?.items.find((i) => i.id === CONTRACT_ITEM_BT);
    expect(item?.issuedCount).toBe(1);

    // 2. FIFO stock pool withdrawal for Perpetual Plaxis 2D
    const fifoIssued = await licenseKeysService.issueCustomerKeys(
      {
        sourceMode: "fifo_pool",
        customerId: CUSTOMER_PC_TG,
        contractId: null,
        productId: PRODUCT_PLAXIS,
        version: "2025",
        quantity: 1,
        issuedAt: "2026-12-01",
        adminNote: "Xuất FIFO Plaxis 2D Vĩnh viễn từ kho dự trữ",
      },
      "Phạm Quốc Hưng",
    );
    expect(fifoIssued).toHaveLength(1);
    expect(fifoIssued[0]?.key.keyCode).toBe("PLX-2025-2D-88E1-3004");
    expect(fifoIssued[0]?.canReturnToPool).toBe(true);

    // Pool row marked allocated with license key ID
    const poolRow = await getKeyPoolRepository().findById(
      "55555555-5555-4555-8555-555555555504",
    );
    expect(poolRow?.poolStatus).toBe("allocated");
    expect(poolRow?.allocatedLicenseKeyId).toBe(fifoIssued[0]?.key.id);
  });

  it("enforces mandatory adminNote when over-issuing contract SKU quantity (BD-02) and when issuing Demo key without contract (BR-3.2.6)", async () => {
    // CONTRACT_ITEM_TG has quantity=20, issuedCount=18 -> issuing 3 (21/20) without note MUST fail
    await expect(
      licenseKeysService.issueCustomerKeys(
        {
          sourceMode: "manual_paste",
          customerId: CUSTOMER_PC_TG,
          contractId: CONTRACT_TG,
          contractItemId: CONTRACT_ITEM_TG,
          productId: PRODUCT_ENJICAD,
          rawText: "ENJI-OVER-0001\nENJI-OVER-0002\nENJI-OVER-0003",
          adminNote: "",
        },
        "Phạm Quốc Hưng",
      ),
    ).rejects.toThrow("vượt mức mua trên dòng Hợp đồng");

    // With adminNote -> MUST succeed (BD-02 never hard-blocks)
    const allowed = await licenseKeysService.issueCustomerKeys(
      {
        sourceMode: "manual_paste",
        customerId: CUSTOMER_PC_TG,
        contractId: CONTRACT_TG,
        contractItemId: CONTRACT_ITEM_TG,
        productId: PRODUCT_ENJICAD,
        rawText: "ENJI-OVER-0001\nENJI-OVER-0002\nENJI-OVER-0003",
        adminNote: "Cấp bổ sung theo phụ lục đang trình ký",
      },
      "Phạm Quốc Hưng",
    );
    expect(allowed).toHaveLength(3);

    // Demo key without contract & without note -> MUST fail (BR-3.2.6)
    await expect(
      licenseKeysService.issueCustomerKeys(
        {
          sourceMode: "manual_paste",
          customerId: CUSTOMER_PC_BT,
          contractId: null,
          productId: PRODUCT_ENJICAD,
          rawText: "ENJI-TRIAL-9999",
          adminNote: null,
        },
        "Phạm Quốc Hưng",
      ),
    ).rejects.toThrow("không gắn Hợp đồng");
  });

  it("revokes direct key (burns checkinTokenHash & decrements issuedCount) AND revokes unactivated pool key returning to pool (BD-10) for re-issue (BR-3.2.4)", async () => {
    // 1. Direct Back-to-Back SketchUp key revoke burns checkinTokenHash & decrements issuedCount
    const directKeyId = "66666666-6666-4666-8666-666666666601";
    const beforeRaw = await getLicenseKeyRepository().findById(directKeyId);
    expect(beforeRaw?.checkinTokenHash).toBe("demo-hash-active-checkin-01");

    const revokedDirect = await licenseKeysService.revokeCustomerKey(
      directKeyId,
      {
        reason: "Cấp nhầm hợp đồng, thu hồi hủy mã",
        returnToPool: false,
      },
      "Phạm Quốc Hưng",
    );
    expect(revokedDirect.returnedToPool).toBe(false);
    expect(revokedDirect.item.key.vendorStatus).toBe("revoked");
    const afterRaw = await getLicenseKeyRepository().findById(directKeyId);
    expect(afterRaw?.checkinTokenHash).toBeNull();

    const contract = await getContractRepository().findById(CONTRACT_TG);
    const item = contract?.items.find((i) => i.id === CONTRACT_ITEM_TG_SKP);
    expect(item?.issuedCount).toBe(1);

    // 2. Perpetual pool key FIFO -> revoke with returnToPool -> re-issue to Customer B without Unique error!
    const issuedFromPool = await licenseKeysService.issueCustomerKeys(
      {
        sourceMode: "fifo_pool",
        customerId: CUSTOMER_PC_TG,
        contractId: null,
        productId: PRODUCT_PLAXIS,
        version: "2025",
        quantity: 1,
        adminNote: "Cấp tạm Plaxis 2D Vĩnh viễn từ kho",
      },
      "Phạm Quốc Hưng",
    );
    const poolKeyId = issuedFromPool[0]!.key.id;
    expect(issuedFromPool[0]?.key.keyCode).toBe("PLX-2025-2D-88E1-3004");

    const revokedPool = await licenseKeysService.revokeCustomerKey(
      poolKeyId,
      {
        reason: "Khách đổi phương án, thu hồi trả về kho",
        returnToPool: true,
      },
      "Phạm Quốc Hưng",
    );
    expect(revokedPool.returnedToPool).toBe(true);

    const poolRow = await getKeyPoolRepository().findById(
      "55555555-5555-4555-8555-555555555504",
    );
    expect(poolRow?.poolStatus).toBe("in_stock");

    const reissued = await licenseKeysService.issueCustomerKeys(
      {
        sourceMode: "fifo_pool",
        customerId: CUSTOMER_PC_BT,
        contractId: null,
        productId: PRODUCT_PLAXIS,
        version: "2025",
        quantity: 1,
        adminNote: "Cấp lại mã Vĩnh viễn đã thu hồi trả kho cho khách mới",
      },
      "Phạm Quốc Hưng",
    );
    expect(reissued).toHaveLength(1);
    expect(reissued[0]?.key.keyCode).toBe("PLX-2025-2D-88E1-3004");
  });

  it("forbids returning an already-activated key to pool (BD-10)", async () => {
    const activatedKeyId = "66666666-6666-4666-8666-666666666602";
    await expect(
      licenseKeysService.revokeCustomerKey(
        activatedKeyId,
        {
          reason: "Thu hồi thử nghiệm",
          returnToPool: true,
        },
        "Phạm Quốc Hưng",
      ),
    ).rejects.toThrow("không thể trả về Kho");
  });
});
