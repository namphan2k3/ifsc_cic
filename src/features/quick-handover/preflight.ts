import "server-only";
import {
  getContractRepository,
  getCustomerRepository,
  getKeyPoolRepository,
  getLicenseKeyRepository,
  getProductRepository,
} from "@/lib/repo-factory";
import {
  normalizeContractCode,
  normalizeTaxCode,
  sanitizeLicenseKey,
} from "@/lib/erp-seam";
import type { Customer } from "@/features/customers/schema";
import type { Contract, ContractItem } from "@/features/contracts/schema";
import type { Product } from "@/features/products/schema";
import type { QuickHandoverInput } from "./schema";

const MIN_KEY_LENGTH = 5;

export interface QuickHandoverPreflightResult {
  product: Product;
  existingCustomer: Customer | null;
  existingContract: Contract | null;
  existingContractItem: ContractItem | null;
  issueCount: number;
  effectiveVersion: string | null;
  effectiveLicenseType: string | null;
}

export function buildDurationLabel(
  expiryMode: string,
  defaultDurationMonths: number | null,
): string {
  if (expiryMode === "fixed_months" && defaultDurationMonths) {
    return `${defaultDurationMonths} tháng`;
  }
  if (expiryMode === "perpetual") return "Vĩnh viễn";
  return "Theo hãng / OpenAPI";
}

function parseAndValidateManualKeys(rawText: string): string[] {
  const lines = rawText.split(/\r?\n/);
  const seen = new Set<string>();
  const codes: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const sanitized = sanitizeLicenseKey(lines[i] ?? "");
    if (!sanitized.cleaned) continue;
    if (sanitized.hasVietnameseDiacritics) {
      throw new Error(
        `Dòng #${i + 1} ("${sanitized.cleaned}") chứa dấu tiếng Việt không hợp lệ.`,
      );
    }
    if (sanitized.cleaned.length < MIN_KEY_LENGTH || /\s/.test(sanitized.cleaned)) {
      throw new Error(`Dòng #${i + 1} ("${sanitized.cleaned}") sai định dạng mã Key.`);
    }
    if (seen.has(sanitized.canonical)) {
      throw new Error(
        `Mã "${sanitized.cleaned}" bị trùng lặp ngay trong danh sách vừa dán.`,
      );
    }
    seen.add(sanitized.canonical);
    codes.push(sanitized.cleaned);
  }

  if (codes.length === 0) {
    throw new Error("Vui lòng dán ít nhất 1 mã License Key hợp lệ.");
  }
  return codes;
}

function validateTaxCodeForEntity(
  normTax: string,
  entityType: "enterprise" | "state_agency" | "individual",
): void {
  if (entityType === "enterprise" && !/^(\d{10}|\d{10}-\d{3})$/.test(normTax)) {
    throw new Error(
      "Mã số thuế Doanh nghiệp phải gồm 10 chữ số hoặc 13 chữ số chi nhánh (VD: 0300942001-012).",
    );
  }
  if (entityType === "state_agency" && normTax.length < 7) {
    throw new Error("Mã ĐVQHNS / Mã số thuế Cơ quan Nhà nước tối thiểu 7 ký tự.");
  }
  if (entityType === "individual" && normTax.length < 9) {
    throw new Error("Số CCCD / SĐT định danh cá nhân tối thiểu 9 ký tự.");
  }
}

/**
 * Runs 100% read-only pre-flight checks BEFORE mutating any repository so a
 * downstream error (stock shortage, duplicate key, over-issuance without note)
 * can never leave behind an orphan customer or contract.
 */
export async function validateQuickHandoverPreflight(
  input: QuickHandoverInput,
): Promise<QuickHandoverPreflightResult> {
  const customerRepo = getCustomerRepository();
  const contractRepo = getContractRepository();
  const productRepo = getProductRepository();
  const keyPoolRepo = getKeyPoolRepository();
  const licenseKeyRepo = getLicenseKeyRepository();

  const product = await productRepo.findById(input.productId);
  if (!product) {
    throw new Error("Sản phẩm phần mềm được chọn không tồn tại.");
  }

  let existingCustomer: Customer | null = null;
  if (input.customerMode === "existing") {
    existingCustomer = await customerRepo.findById(input.customerId!);
    if (!existingCustomer) {
      throw new Error("Khách hàng được chọn không tồn tại.");
    }
  } else {
    const nc = input.newCustomer!;
    const normTax = normalizeTaxCode(nc.taxCode);
    validateTaxCodeForEntity(normTax, nc.entityType);
    const dupTax = await customerRepo.findByTaxCode(normTax);
    if (dupTax) {
      throw new Error(
        `Mã số thuế "${normTax}" đã tồn tại trên hệ thống (${dupTax.companyName}). Vui lòng chọn trực tiếp khách hàng này.`,
      );
    }
  }

  const manualCodes =
    input.sourceMode === "manual_paste"
      ? parseAndValidateManualKeys(input.rawText ?? "")
      : [];
  const issueCount =
    input.sourceMode === "fifo_pool" ? (input.quantity ?? 1) : manualCodes.length;

  let existingContract: Contract | null = null;
  let existingContractItem: ContractItem | null = null;

  if (input.contractMode === "existing") {
    existingContract = await contractRepo.findById(input.contractId!);
    if (!existingContract) {
      throw new Error("Hợp đồng được chọn không tồn tại.");
    }
    if (existingCustomer && existingContract.customerId !== existingCustomer.id) {
      throw new Error("Hợp đồng được chọn không thuộc khách hàng này.");
    }
    if (existingContract.contractStatus === "cancelled") {
      throw new Error("Không thể bàn giao Key cho hợp đồng đã hủy.");
    }
    existingContractItem = input.contractItemId
      ? existingContract.items.find((it) => it.id === input.contractItemId) ?? null
      : existingContract.items.find((it) => it.productId === product.id) ?? null;

    if (!existingContractItem) {
      throw new Error("Vui lòng chọn đúng dòng sản phẩm thuộc Hợp đồng đã chọn.");
    }
    if (
      existingContractItem.productId &&
      existingContractItem.productId !== product.id
    ) {
      throw new Error("Sản phẩm bàn giao không khớp với dòng sản phẩm trên Hợp đồng.");
    }

    // `BD-02` / `BR-3.3.4`: Over-issuance requires mandatory adminNote
    if (existingContractItem.issuedCount + issueCount > existingContractItem.quantity) {
      if (!input.adminNote || input.adminNote.trim().length < 3) {
        throw new Error(
          `Số lượng cấp vượt mức mua trên dòng Hợp đồng (${existingContractItem.issuedCount + issueCount}/${existingContractItem.quantity}). Vui lòng nhập lý do vào Ghi chú nội bộ.`,
        );
      }
    }
  } else {
    const normContract = normalizeContractCode(input.newContract!.contractCode);
    const dupContract = await contractRepo.findByCode(normContract);
    if (dupContract) {
      throw new Error(`Số Hợp đồng "${normContract}" đã tồn tại trên hệ thống.`);
    }
  }

  const effectiveVersion =
    input.version ?? existingContractItem?.version ?? product.version ?? null;
  const effectiveLicenseType = input.licenseTypeLabel ?? null;

  if (input.sourceMode === "fifo_pool") {
    const inStock = await keyPoolRepo.findAll({
      productId: product.id,
      status: "in_stock",
    });
    const matchedStock = inStock.filter((row) => {
      if (effectiveVersion && row.version && row.version !== effectiveVersion) {
        return false;
      }
      if (
        effectiveLicenseType &&
        row.licenseTypeLabel &&
        row.licenseTypeLabel !== effectiveLicenseType
      ) {
        return false;
      }
      return true;
    });
    if (matchedStock.length < issueCount) {
      throw new Error(
        `Kho chỉ còn ${matchedStock.length} Key phù hợp sẵn sàng (cần rút ${issueCount} Key). Vui lòng nhập thêm vào Kho hoặc chuyển sang Dán Smart Paste.`,
      );
    }
  } else {
    const canonicals = manualCodes.map((c) => c.toUpperCase());
    const [activeInPool, activeInKeys] = await Promise.all([
      keyPoolRepo.findActiveCanonicalCodes(canonicals),
      licenseKeyRepo.findActiveCicCanonicalCodes(canonicals),
    ]);
    for (const code of manualCodes) {
      const canon = code.toUpperCase();
      if (activeInKeys.has(canon)) {
        throw new Error(
          `Mã License Key "${code}" đang được cấp cho một khách hàng khác.`,
        );
      }
      if (activeInPool.has(canon)) {
        throw new Error(
          `Mã License Key "${code}" đang nằm trong Kho dữ liệu Keys — vui lòng chọn nguồn "Rút FIFO từ Kho".`,
        );
      }
    }
  }

  return {
    product,
    existingCustomer,
    existingContract,
    existingContractItem,
    issueCount,
    effectiveVersion,
    effectiveLicenseType,
  };
}
