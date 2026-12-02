import { describe, it, expect, beforeEach } from "vitest";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { contractsService } from "@/features/contracts/service";
import { toContract } from "@/features/contracts/db.repo";

describe("Contracts Service, BR-2.5.1..6 Guards & SQL Mapping (Mốc 2.5)", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetRepositoriesForTest();
  });

  it("creates contract with snapshot items, rejects empty items and duplicate contractCode", async () => {
    await expect(
      contractsService.createContract({
        contractCode: "HD-EMPTY-01",
        customerId: "33333333-3333-4333-8333-333333333301",
        items: [],
      }),
    ).rejects.toThrow(/ít nhất 01 dòng/);

    await expect(
      contractsService.createContract({
        contractCode: "HĐ-2026/084-CIC-PM",
        customerId: "33333333-3333-4333-8333-333333333301",
        items: [
          {
            productId: "11111111-1111-4111-8111-111111111101",
            productNameSnapshot: "enjiCAD 2025",
            quantity: 2,
          },
        ],
      }),
    ).rejects.toThrow(/đã tồn tại/);

    const created = await contractsService.createContract({
      contractCode: "  hđ-2026/199-cic-pm ",
      customerId: "33333333-3333-4333-8333-333333333301",
      signedDate: "2026-12-01",
      saleOwnerName: "Lê Minh Tuấn",
      saleOwnerEmail: "tuan.lm@cic.com.vn",
      items: [
        {
          productId: "11111111-1111-4111-8111-111111111101",
          productNameSnapshot: "Phần mềm enjiCAD 2025 PRO",
          quantity: 10,
        },
      ],
    });
    expect(created.contract.contractCode).toBe("HĐ-2026/199-CIC-PM");
    expect(created.totalQuantity).toBe(10);
  });

  it("enforces BR-2.5.5 immutability guards when contract already has issued keys", async () => {
    const existingId = "55555555-5555-4555-8555-555555555501"; // has 3 issued keys (1 enjiCAD + 2 SketchUp) & 1 doc

    // 1. Block cancellation
    await expect(
      contractsService.updateContract(existingId, { contractStatus: "cancelled" }),
    ).rejects.toThrow(/Không thể hủy/);

    // 2. Block changing customerId
    await expect(
      contractsService.updateContract(existingId, {
        customerId: "33333333-3333-4333-8333-333333333302",
      }),
    ).rejects.toThrow(/Không thể đổi đơn vị khách hàng/);

    // 3. Block deleting item with issuedCount > 0
    await expect(
      contractsService.updateContract(existingId, {
        items: [
          {
            productId: "11111111-1111-4111-8111-111111111102",
            productNameSnapshot: "Other product",
            quantity: 5,
          },
        ],
      }),
    ).rejects.toThrow(/Không thể xóa dòng sản phẩm/);

    // 4. Block changing productId of an issued item
    await expect(
      contractsService.updateContract(existingId, {
        items: [
          {
            id: "55555555-5555-4555-8555-555555555601",
            productId: "11111111-1111-4111-8111-111111111102",
            productNameSnapshot: "Swapped Product",
            quantity: 20,
          },
        ],
      }),
    ).rejects.toThrow(/Không thể đổi sản phẩm/);

    // 5. Allow editing quantity & detect over-issued flag (BD-02)
    const updated = await contractsService.updateContract(existingId, {
      items: [
        {
          id: "55555555-5555-4555-8555-555555555601",
          productId: "11111111-1111-4111-8111-111111111101",
          productNameSnapshot: "Phần mềm enjiCAD 2025 PRO Perpetual",
          quantity: 3,
        },
        {
          id: "55555555-5555-4555-8555-555555555604",
          productId: "11111111-1111-4111-8111-111111111102",
          productNameSnapshot: "Phần mềm SketchUp Studio – 12 tháng",
          quantity: 1,
        },
      ],
    });
    expect(updated.hasOverIssuedItem).toBe(true);
    expect(updated.totalQuantity).toBe(4);
  });

  it("maps SQL cic_license.contracts & contract_items snake_case rows 1-to-1", () => {
    const mapped = toContract(
      {
        id: "66666666-6666-4666-8666-666666666601",
        contract_code: "HĐ-2026/200-CIC",
        customer_id: "33333333-3333-4333-8333-333333333301",
        buyer_customer_id: null,
        signed_date: "2026-12-01",
        contract_status: "active",
        lead_unit: "DCS",
        sale_owner_name: "Lê Minh Tuấn",
        sale_owner_email: "tuan.lm@cic.com.vn",
        data_origin: "manual",
        erp_contract_id: null,
        erp_synced_at: null,
        erp_raw_snapshot: null,
        note: null,
        created_at: "2026-12-01T00:00:00.000Z",
        updated_at: "2026-12-01T00:00:00.000Z",
      },
      [
        {
          id: "66666666-6666-4666-8666-666666666611",
          contract_id: "66666666-6666-4666-8666-666666666601",
          product_id: "11111111-1111-4111-8111-111111111101",
          product_name_snapshot: "enjiCAD 2025 PRO",
          vendor_supplier: "enjiCAD Software",
          delivery_method: "Điện tử",
          version: "2025",
          license_duration_label: "Vĩnh viễn",
          warranty_info: "12 tháng",
          quantity: 10,
          issued_count: 4,
          created_at: "2026-12-01T00:00:00.000Z",
        },
      ],
      2,
    );
    expect(mapped.contractCode).toBe("HĐ-2026/200-CIC");
    expect(mapped.docsCount).toBe(2);
    expect(mapped.items[0]?.productNameSnapshot).toBe("enjiCAD 2025 PRO");
    expect(mapped.items[0]?.issuedCount).toBe(4);
  });
});
