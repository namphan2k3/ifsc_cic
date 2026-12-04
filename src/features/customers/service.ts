import "server-only";
import { getCustomerRepository } from "@/lib/repo-factory";
import { normalizeTaxCode } from "@/lib/erp-seam";
import {
  lookupTaxCodeExternal,
  type TaxLookupKind,
} from "@/lib/integrations/tax-lookup";
import {
  CreateCustomerInputSchema,
  UpdateCustomerInputSchema,
  type Customer,
  type EntityType,
  type TaxCodeLookupResult,
} from "./schema";
import type { CustomerFilter } from "./repository";

function validateTaxCodeFormat(normTax: string, entityType: EntityType): void {
  if (entityType === "enterprise") {
    if (!/^(\d{10}|\d{10}-\d{3})$/.test(normTax)) {
      throw new Error(
        "Mã số thuế Doanh nghiệp phải gồm 10 chữ số hoặc 13 chữ số chi nhánh (VD: 0300942001-012).",
      );
    }
    return;
  }
  if (entityType === "state_agency" && normTax.length < 7) {
    throw new Error("Mã ĐVQHNS / Mã số thuế Cơ quan Nhà nước tối thiểu 7 ký tự.");
  }
  if (entityType === "individual" && normTax.length < 9) {
    throw new Error("Số CCCD / SĐT định danh cá nhân tối thiểu 9 ký tự.");
  }
}

export const customersService = {
  async listCustomers(filter?: CustomerFilter): Promise<Customer[]> {
    const repo = getCustomerRepository();
    return repo.findAll(filter);
  },

  async getCustomerById(id: string): Promise<Customer | null> {
    const repo = getCustomerRepository();
    return repo.findById(id);
  },

  async createCustomer(rawInput: unknown): Promise<Customer> {
    const parsed = CreateCustomerInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Thông tin khách hàng không hợp lệ.",
      );
    }

    const normTax = normalizeTaxCode(parsed.data.taxCode);
    validateTaxCodeFormat(normTax, parsed.data.entityType);

    const repo = getCustomerRepository();
    const existing = await repo.findByTaxCode(normTax);
    if (existing) {
      throw new Error(
        `Mã số thuế "${normTax}" đã tồn tại trên hệ thống (${existing.companyName}).`,
      );
    }

    return repo.create({
      ...parsed.data,
      taxCode: normTax,
    });
  },

  async updateCustomer(id: string, rawInput: unknown): Promise<Customer> {
    const parsed = UpdateCustomerInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Thông tin cập nhật khách hàng không hợp lệ.",
      );
    }

    const repo = getCustomerRepository();
    const current = await repo.findById(id);
    if (!current) {
      throw new Error("Không tìm thấy hồ sơ khách hàng cần cập nhật.");
    }

    const nextEntityType = parsed.data.entityType ?? current.entityType;
    const nextTax = parsed.data.taxCode
      ? normalizeTaxCode(parsed.data.taxCode)
      : current.taxCode;
    validateTaxCodeFormat(nextTax, nextEntityType);

    if (nextTax !== current.taxCode) {
      const duplicate = await repo.findByTaxCode(nextTax);
      if (duplicate && duplicate.id !== id) {
        throw new Error(
          `Mã số thuế "${nextTax}" đã thuộc về đơn vị "${duplicate.companyName}".`,
        );
      }
    }

    return repo.update(id, {
      ...parsed.data,
      taxCode: nextTax,
    });
  },

  async lookupTaxCode(rawTaxCode: string): Promise<TaxCodeLookupResult> {
    const started = Date.now();
    const normTax = normalizeTaxCode(rawTaxCode);

    const isBusiness = /^(\d{10}|\d{10}-\d{3})$/.test(normTax);
    const isHousehold = /^\d{12}$/.test(normTax);
    if (!isBusiness && !isHousehold) {
      return {
        found: false,
        fallback: true,
        taxCode: normTax,
        latencyMs: Date.now() - started,
        message:
          "Mã số thuế chưa đúng định dạng (10 số, 13 số chi nhánh hoặc 12 số hộ kinh doanh).",
      };
    }

    // Check internal directory first for instant hit
    const existing = await getCustomerRepository().findByTaxCode(normTax);
    if (existing) {
      return {
        found: true,
        fallback: false,
        taxCode: normTax,
        latencyMs: Date.now() - started,
        provider: "internal",
        message: "Đã khớp hồ sơ có sẵn trong hệ thống CIC.",
        data: {
          companyName: existing.companyName,
          shortName: existing.shortName,
          address: existing.address,
          province: existing.province,
        },
      };
    }

    // External pluggable provider chain (Casso IDKit -> VietQR fallback) under 3000ms hard timeout (BR-2.3.3)
    const kind: TaxLookupKind = isHousehold ? "household" : "business";
    const external = await lookupTaxCodeExternal(normTax, kind, { timeoutMs: 3000 });

    if (external.status === "found" && external.record) {
      const rec = external.record;
      const statusWarning =
        rec.isTaxActive === false && rec.taxStatus
          ? ` Lưu ý: ${rec.taxStatus}.`
          : "";
      return {
        found: true,
        fallback: false,
        taxCode: rec.taxCode || normTax,
        latencyMs: Date.now() - started,
        provider: external.provider,
        message: `Đã khớp dữ liệu pháp nhân từ Cổng Tổng cục Thuế.${statusWarning}`,
        data: {
          companyName: rec.companyName,
          shortName: rec.shortName,
          address: rec.address,
          province: rec.province,
          taxDepartment: rec.taxDepartment,
          taxStatus: rec.taxStatus,
          isTaxActive: rec.isTaxActive,
        },
      };
    }

    if (external.status === "not_found") {
      return {
        found: false,
        fallback: true,
        taxCode: normTax,
        latencyMs: Date.now() - started,
        provider: external.provider,
        message:
          external.message ??
          `Không tìm thấy MST "${normTax}" trên cổng tra cứu. Bạn có thể tự nhập tay.`,
      };
    }

    return {
      found: false,
      fallback: true,
      taxCode: normTax,
      latencyMs: Date.now() - started,
      provider: external.provider,
      message:
        "Tra cứu tự động quá 3 giây hoặc cổng tra cứu tạm thời gián đoạn. Vui lòng nhập tay thông tin pháp nhân.",
    };
  },
};
