import { describe, it, expect, beforeEach } from "vitest";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { resetMockCustomersStoreForTest } from "@/features/customers/mock.repo";
import { toCustomer } from "@/features/customers/db.repo";
import { customersService } from "@/features/customers/service";
import { normalizeTaxCode } from "@/lib/erp-seam";

describe("Customers Service, Canonical 13-Digit MST & SQL Mapping (Mốc 2.3)", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetMockCustomersStoreForTest();
    resetRepositoriesForTest();
  });

  it("canonicalizes 13-digit branch MST into XXXXXXXXXX-XXX and prevents duplicates (BR-2.3.1, BR-2.3.2)", async () => {
    expect(normalizeTaxCode("0300942001020")).toBe("0300942001-020");
    expect(normalizeTaxCode(" 0300942001 - 020 ")).toBe("0300942001-020");

    await expect(
      customersService.createCustomer({
        entityType: "enterprise",
        taxCode: "0300942001020",
        companyName: "Trùng Điện lực Tiền Giang",
      }),
    ).rejects.toThrow(/đã tồn tại/);
  });

  it("validates entity_type-specific tax codes and supports state_agency & individual manual entry (BD-03)", async () => {
    await expect(
      customersService.createCustomer({
        entityType: "enterprise",
        taxCode: "12345",
        companyName: "Doanh nghiệp MST sai",
      }),
    ).rejects.toThrow(/10 chữ số/);

    const stateAgency = await customersService.createCustomer({
      entityType: "state_agency",
      taxCode: "1054829",
      companyName: "Ban QLDA Đầu tư Xây dựng Tỉnh Bắc Ninh",
      province: "Bắc Ninh",
    });
    expect(stateAgency.taxCode).toBe("1054829");
    expect(stateAgency.entityType).toBe("state_agency");

    const updated = await customersService.updateCustomer(stateAgency.id, {
      representativeName: "Nguyễn Văn Hùng",
      representativeTitle: "Giám đốc Ban",
    });
    expect(updated.representativeName).toBe("Nguyễn Văn Hùng");
  });

  it("returns instant internal hit on lookupTaxCode and safe fallback for malformed MST (BR-2.3.3)", async () => {
    const hit = await customersService.lookupTaxCode("0300942001020");
    expect(hit.found).toBe(true);
    expect(hit.taxCode).toBe("0300942001-020");
    expect(hit.data?.companyName).toContain("TIỀN GIANG");

    const fallback = await customersService.lookupTaxCode("ABC");
    expect(fallback.found).toBe(false);
    expect(fallback.fallback).toBe(true);
  });

  it("maps SQL cic_license.customers 21-column row to camelCase 1-to-1", () => {
    const mapped = toCustomer({
      id: "44444444-4444-4444-8444-444444444401",
      tax_code: "0100107862",
      entity_type: "enterprise",
      company_name: "Tổng Công ty TEDI",
      short_name: "TEDI",
      company_role: "customer",
      province: "Hà Nội",
      address: "278 Tôn Đức Thắng, Hà Nội",
      representative_name: "Phạm Hữu Sơn",
      representative_title: "Tổng Giám đốc",
      phone: "024 3851 4431",
      email: "cntt@tedi.vn",
      website: "https://tedi.vn",
      lead_unit: "DCS",
      sale_owner_name: "Nguyễn Thị Lan Anh",
      sale_owner_email: "anh.ntl@cic.com.vn",
      data_origin: "manual",
      erp_company_id: null,
      erp_synced_at: null,
      note: null,
      created_at: "2026-01-10T08:00:00.000Z",
      updated_at: "2026-01-10T08:00:00.000Z",
    });
    expect(mapped.taxCode).toBe("0100107862");
    expect(mapped.representativeName).toBe("Phạm Hữu Sơn");
    expect(mapped.saleOwnerEmail).toBe("anh.ntl@cic.com.vn");
  });
});
