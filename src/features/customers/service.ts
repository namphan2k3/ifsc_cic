import "server-only";
import { getCustomerRepository } from "@/lib/repo-factory";
import { normalizeTaxCode } from "@/lib/erp-seam";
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

function extractProvinceFromAddress(address: string | null): string | null {
  if (!address) return null;
  const parts = address
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const last = parts[parts.length - 1];
  if (!last) return null;
  return last.replace(/^(Thành phố|TP\.|Tỉnh)\s+/i, "").trim() || null;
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

    if (!/^(\d{10}|\d{10}-\d{3})$/.test(normTax)) {
      return {
        found: false,
        fallback: true,
        taxCode: normTax,
        latencyMs: Date.now() - started,
        message: "Mã số thuế doanh nghiệp chưa đúng định dạng 10 hoặc 13 số.",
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
        message: "Đã khớp hồ sơ có sẵn trong hệ thống CIC.",
        data: {
          companyName: existing.companyName,
          shortName: existing.shortName,
          address: existing.address,
          province: existing.province,
        },
      };
    }

    // External VietQR business lookup with strict 3000ms hard timeout (BR-2.3.3)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(
        `https://api.vietqr.io/v2/business/${encodeURIComponent(normTax)}`,
        {
          signal: controller.signal,
          headers: { Accept: "application/json" },
          cache: "no-store",
        },
      );
      if (!res.ok) {
        return {
          found: false,
          fallback: true,
          taxCode: normTax,
          latencyMs: Date.now() - started,
          message:
            "Không tra cứu được tự động từ cổng thông tin. Vui lòng nhập tay thông tin pháp nhân.",
        };
      }
      const json = (await res.json()) as {
        code?: string;
        data?: { name?: string; shortName?: string; address?: string } | null;
      };
      if (json.code !== "00" || !json.data?.name) {
        return {
          found: false,
          fallback: true,
          taxCode: normTax,
          latencyMs: Date.now() - started,
          message: `Không tìm thấy MST "${normTax}" trên cổng tra cứu. Bạn có thể tự nhập tay.`,
        };
      }

      const address = json.data.address?.trim() || null;
      return {
        found: true,
        fallback: false,
        taxCode: normTax,
        latencyMs: Date.now() - started,
        message: "Đã khớp dữ liệu pháp nhân từ Cổng thông tin Quốc gia.",
        data: {
          companyName: json.data.name.trim(),
          shortName: json.data.shortName?.trim() || null,
          address,
          province: extractProvinceFromAddress(address),
        },
      };
    } catch {
      return {
        found: false,
        fallback: true,
        taxCode: normTax,
        latencyMs: Date.now() - started,
        message:
          "Tra cứu tự động quá 3 giây hoặc mất kết nối. Vui lòng nhập tay thông tin pháp nhân.",
      };
    } finally {
      clearTimeout(timeoutId);
    }
  },
};
