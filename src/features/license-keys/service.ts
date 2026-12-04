import "server-only";
import { withOptionalDbTransaction } from "@/lib/db/pool";
import { loadServerEnv } from "@/lib/env";
import {
  getContractRepository,
  getCustomerRepository,
  getHandoverDocumentRepository,
  getKeyPoolRepository,
  getLicenseKeyRepository,
  getProductRepository,
} from "@/lib/repo-factory";
import { sanitizeLicenseKey } from "@/lib/erp-seam";
import { addMonthsClampedIso } from "@/lib/date-utils";
import { computeEffectiveVendorStatus } from "@/lib/license-status";
import {
  IssueCustomerKeysInputSchema,
  RevokeCustomerKeyInputSchema,
  SafeLicenseKeySchema,
  UpdateCustomerKeyInputSchema,
  type LicenseKey,
  type LicenseKeyListItem,
} from "./schema";
import type { LicenseKeyFilter } from "./repository";

const MIN_KEY_LENGTH = 5;

function toSafeKey(key: LicenseKey) {
  const { checkinTokenHash: _omitted, ...safe } = key;
  return SafeLicenseKeySchema.parse(safe);
}

async function enrichKeys(keys: LicenseKey[]): Promise<LicenseKeyListItem[]> {
  const [customers, contracts, products, poolItems, issuedDocs] = await Promise.all([
    getCustomerRepository().findAll(),
    getContractRepository().findAll(),
    getProductRepository().findAll(),
    getKeyPoolRepository().findAll(),
    getHandoverDocumentRepository().findAll({ docStatus: "issued" }),
  ]);

  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const contractMap = new Map(contracts.map((c) => [c.id, c]));
  const productMap = new Map(products.map((p) => [p.id, p]));
  const poolByKeyId = new Map<string, string>();
  for (const p of poolItems) {
    if (p.allocatedLicenseKeyId) {
      poolByKeyId.set(p.allocatedLicenseKeyId, p.id);
    }
  }

  const issuedDocsByKeyId = new Map<string, string[]>();
  for (const doc of issuedDocs) {
    for (const kid of doc.licenseKeyIds) {
      const list = issuedDocsByKeyId.get(kid) ?? [];
      list.push(doc.docNumber);
      issuedDocsByKeyId.set(kid, list);
    }
  }

  return keys.map((key) => {
    const customer = customerMap.get(key.customerId);
    const contract = key.contractId ? contractMap.get(key.contractId) : undefined;
    const product = key.productId ? productMap.get(key.productId) : undefined;
    const sourcePoolId = poolByKeyId.get(key.id) ?? null;
    const canReturnToPool =
      sourcePoolId !== null &&
      key.vendorStatus !== "revoked" &&
      key.activatedAt === null &&
      key.usageStatus === "unused";

    const liveLinkedDocs = issuedDocsByKeyId.get(key.id) ?? [];
    const effectiveVendorStatus = computeEffectiveVendorStatus(
      key.vendorStatus,
      key.expiredAt,
    );

    return {
      key: toSafeKey({
        ...key,
        vendorStatus: effectiveVendorStatus,
        linkedIssuedDocs: liveLinkedDocs,
      }),
      companyName: customer?.companyName ?? "Khách hàng không xác định",
      taxCode: customer?.taxCode ?? "—",
      contractCode: contract?.contractCode ?? null,
      productCode: product?.code ?? "—",
      productName: product?.name ?? key.customProductName ?? "Sản phẩm không xác định",
      vendorName: product?.vendorName ?? key.customVendorName ?? "—",
      expiryMode: product?.expiryMode ?? "fixed_months",
      sourcePoolId,
      canReturnToPool,
    };
  });
}

function normalizeDateInputToIso(raw: string | null): string | null {
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return `${raw}T00:00:00.000Z`;
  }
  return raw;
}

export const licenseKeysService = {
  async listCustomerKeys(filter?: LicenseKeyFilter): Promise<LicenseKeyListItem[]> {
    const repo = getLicenseKeyRepository();
    // Single-pass load + enrich (avoids double full-table reads when searching by company/contract/product)
    const rawKeys = await repo.findAll({
      ...filter,
      search: undefined,
      isCicProvided: true,
    });
    const enriched = await enrichKeys(rawKeys);

    const q = filter?.search?.trim().toLowerCase();
    if (!q) return enriched;

    return enriched.filter((item) => {
      return (
        item.key.keyCode.toLowerCase().includes(q) ||
        item.companyName.toLowerCase().includes(q) ||
        item.taxCode.toLowerCase().includes(q) ||
        (item.contractCode?.toLowerCase().includes(q) ?? false) ||
        item.productName.toLowerCase().includes(q) ||
        item.productCode.toLowerCase().includes(q) ||
        (item.key.pcName?.toLowerCase().includes(q) ?? false) ||
        (item.key.macAddress?.toLowerCase().includes(q) ?? false) ||
        (item.key.endUserName?.toLowerCase().includes(q) ?? false)
      );
    });
  },

  async issueCustomerKeys(
    rawInput: unknown,
    actorName: string,
  ): Promise<LicenseKeyListItem[]> {
    const parsed = IssueCustomerKeysInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu cấp Key không hợp lệ.");
    }
    const input = parsed.data;

    const [customer, product] = await Promise.all([
      getCustomerRepository().findById(input.customerId),
      getProductRepository().findById(input.productId),
    ]);
    if (!customer) throw new Error("Khách hàng được chọn không tồn tại.");
    if (!product) throw new Error("Sản phẩm phần mềm được chọn không tồn tại.");

    // Determine count & validate contract rules (`BR-3.2.2`, `BR-3.2.6`)
    const parsedManualCodes: string[] = [];
    if (input.sourceMode === "manual_paste") {
      const rawLines = (input.rawText ?? "").split(/\r?\n/);
      const seen = new Set<string>();
      for (let i = 0; i < rawLines.length; i += 1) {
        const sanitized = sanitizeLicenseKey(rawLines[i] ?? "");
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
            `Mã "${sanitized.cleaned}" bị trùng lặp ngay trong danh sách vừa nhập.`,
          );
        }
        seen.add(sanitized.canonical);
        parsedManualCodes.push(sanitized.cleaned);
      }
      if (parsedManualCodes.length === 0) {
        throw new Error("Vui lòng nhập ít nhất 1 mã License Key hợp lệ.");
      }
    }

    const issueCount =
      input.sourceMode === "fifo_pool"
        ? input.quantity ?? 1
        : parsedManualCodes.length;

    let selectedContract = null;
    let selectedContractItem = null;

    if (!input.contractId) {
      // `BR-3.2.6`: Demo/Trial/Warranty keys without contract require adminNote
      if (!input.adminNote || input.adminNote.trim().length < 3) {
        throw new Error(
          "Khi cấp Key lẻ / Demo không gắn Hợp đồng, bắt buộc nhập lý do vào Ghi chú nội bộ.",
        );
      }
    } else {
      selectedContract = await getContractRepository().findById(input.contractId);
      if (!selectedContract) {
        throw new Error("Hợp đồng được chọn không tồn tại.");
      }
      if (selectedContract.customerId !== input.customerId) {
        throw new Error("Hợp đồng được chọn không thuộc khách hàng này.");
      }
      if (selectedContract.contractStatus === "cancelled") {
        throw new Error("Không thể cấp Key cho hợp đồng đã hủy.");
      }
      selectedContractItem = input.contractItemId
        ? selectedContract.items.find((it) => it.id === input.contractItemId) ?? null
        : selectedContract.items.find((it) => it.productId === input.productId) ?? null;

      if (!selectedContractItem) {
        throw new Error(
          "Vui lòng chọn đúng dòng sản phẩm thuộc Hợp đồng đã chọn.",
        );
      }
      if (
        selectedContractItem.productId &&
        selectedContractItem.productId !== input.productId
      ) {
        throw new Error("Sản phẩm cấp Key không khớp với dòng sản phẩm trên Hợp đồng.");
      }

      // `BD-02` / `BR-3.2.2`: Over-issuance warning requires mandatory adminNote
      if (selectedContractItem.issuedCount + issueCount > selectedContractItem.quantity) {
        if (!input.adminNote || input.adminNote.trim().length < 3) {
          throw new Error(
            `Số lượng cấp vượt mức mua trên dòng Hợp đồng (${selectedContractItem.issuedCount + issueCount}/${selectedContractItem.quantity}). Vui lòng nhập lý do vào Ghi chú nội bộ.`,
          );
        }
      }
    }

    // `BD-11` / `BR-3.2.1`: Calculate default expiry from issuedAt for fixed_months
    const issuedIso =
      normalizeDateInputToIso(input.issuedAt) ??
      `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;

    let resolvedExpiredAt = normalizeDateInputToIso(input.expiredAt);
    if (!resolvedExpiredAt && product.expiryMode === "fixed_months" && product.defaultDurationMonths) {
      resolvedExpiredAt = addMonthsClampedIso(issuedIso, product.defaultDurationMonths);
    }

    const version = input.version ?? selectedContractItem?.version ?? product.version;
    const licenseTypeLabel = input.licenseTypeLabel ?? null;
    const warrantyInfo = input.warrantyInfo ?? selectedContractItem?.warrantyInfo ?? null;
    const saleOwnerEmail =
      selectedContract?.saleOwnerEmail ?? customer.saleOwnerEmail ?? null;

    const licenseKeyRepo = getLicenseKeyRepository();
    const keyPoolRepo = getKeyPoolRepository();

    const createdKeys = await withOptionalDbTransaction(async () => {
      let inserted: LicenseKey[] = [];

      if (input.sourceMode === "fifo_pool") {
        const pickedFromPool = await keyPoolRepo.withdrawFifo({
          productId: input.productId,
          quantity: issueCount,
          version,
          licenseTypeLabel,
        });

        try {
          inserted = await licenseKeyRepo.createBatch(
            pickedFromPool.map((poolRow) => {
              const finalExpiredAt = resolvedExpiredAt ?? poolRow.expiredAt;
              // `BD-16`: Only `vendor_api` keys with NO expiry date start as `initialized`
              const initialVendorStatus =
                product.expiryMode === "vendor_api" && !finalExpiredAt
                  ? "initialized"
                  : computeEffectiveVendorStatus("activated", finalExpiredAt);
              return {
                customerId: input.customerId,
                contractId: selectedContract?.id ?? null,
                contractItemId: selectedContractItem?.id ?? null,
                isCicProvided: true,
                productId: input.productId,
                keyCode: poolRow.keyCode,
                deliveryMethod: selectedContractItem?.deliveryMethod ?? product.deliveryMethod,
                licenseTypeLabel: poolRow.licenseTypeLabel ?? licenseTypeLabel,
                version: poolRow.version ?? version,
                warrantyInfo,
                vendorStatus: initialVendorStatus,
                issuedAt: issuedIso,
                expiredAt: finalExpiredAt,
                saleOwnerEmail,
                adminNote: input.adminNote,
                updatedByActor: actorName,
              };
            }),
          );

          for (let i = 0; i < pickedFromPool.length; i += 1) {
            const poolRow = pickedFromPool[i];
            const created = inserted[i];
            if (poolRow && created) {
              await keyPoolRepo.markAllocated(poolRow.id, created.id);
            }
          }
        } catch (err) {
          // Manual rollback only needed in mock mode (PostgreSQL rolls back transaction automatically)
          if (loadServerEnv().DATA_SOURCE !== "db") {
            for (const poolRow of pickedFromPool) {
              await keyPoolRepo.markAllocated(poolRow.id, poolRow.id);
              await keyPoolRepo.returnToPoolByLicenseKeyId(poolRow.id);
            }
          }
          throw err;
        }
      } else {
        // Cross-check active pool codes so manual paste never conflicts with active stock
        const canonicals = parsedManualCodes.map((c) => c.toUpperCase());
        const [activeInPool, activeInKeys] = await Promise.all([
          keyPoolRepo.findActiveCanonicalCodes(canonicals),
          licenseKeyRepo.findActiveCicCanonicalCodes(canonicals),
        ]);
        for (const code of parsedManualCodes) {
          const canon = code.toUpperCase();
          if (activeInKeys.has(canon)) {
            throw new Error(`Mã License Key "${code}" đang được cấp cho một khách hàng khác.`);
          }
          if (activeInPool.has(canon)) {
            throw new Error(
              `Mã License Key "${code}" đang nằm trong Kho dữ liệu Keys — vui lòng chọn nguồn "Rút FIFO từ Kho".`,
            );
          }
        }

        const initialManualVendorStatus =
          product.expiryMode === "vendor_api" && !resolvedExpiredAt
            ? "initialized"
            : computeEffectiveVendorStatus("activated", resolvedExpiredAt);

        inserted = await licenseKeyRepo.createBatch(
          parsedManualCodes.map((code) => ({
            customerId: input.customerId,
            contractId: selectedContract?.id ?? null,
            contractItemId: selectedContractItem?.id ?? null,
            isCicProvided: true,
            productId: input.productId,
            keyCode: code,
            deliveryMethod: selectedContractItem?.deliveryMethod ?? product.deliveryMethod,
            licenseTypeLabel,
            version,
            warrantyInfo,
            vendorStatus: initialManualVendorStatus,
            issuedAt: issuedIso,
            expiredAt: resolvedExpiredAt,
            saleOwnerEmail,
            adminNote: input.adminNote,
            updatedByActor: actorName,
          })),
        );
      }

      if (selectedContract && selectedContractItem) {
        await getContractRepository().adjustItemIssuedCount(
          selectedContract.id,
          selectedContractItem.id,
          inserted.length,
        );
      }

      return inserted;
    });

    return enrichKeys(createdKeys);
  },

  async updateCustomerKey(
    id: string,
    rawInput: unknown,
    actorName: string,
  ): Promise<LicenseKeyListItem> {
    const parsed = UpdateCustomerKeyInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu cập nhật không hợp lệ.");
    }
    const normalized = {
      ...parsed.data,
      issuedAt:
        parsed.data.issuedAt !== undefined
          ? normalizeDateInputToIso(parsed.data.issuedAt)
          : undefined,
      expiredAt:
        parsed.data.expiredAt !== undefined
          ? normalizeDateInputToIso(parsed.data.expiredAt)
          : undefined,
    };

    const updated = await getLicenseKeyRepository().updateAdminFields(
      id,
      normalized,
      actorName,
    );
    const enriched = await enrichKeys([updated]);
    const first = enriched[0];
    if (!first) throw new Error("Không thể tải lại thông tin Key sau cập nhật.");
    return first;
  },

  async revokeCustomerKey(
    id: string,
    rawInput: unknown,
    actorName: string,
  ): Promise<{ item: LicenseKeyListItem; returnedToPool: boolean }> {
    const parsed = RevokeCustomerKeyInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu thu hồi không hợp lệ.");
    }

    const repo = getLicenseKeyRepository();
    const existing = await repo.findById(id);
    if (!existing) {
      throw new Error("Không tìm thấy bản ghi License Key.");
    }
    if (existing.vendorStatus === "revoked") {
      throw new Error("Bản ghi License Key này đã được thu hồi trước đó.");
    }

    const poolRepo = getKeyPoolRepository();
    const allPool = await poolRepo.findAll();
    const linkedPool = allPool.find((p) => p.allocatedLicenseKeyId === id) ?? null;

    if (parsed.data.returnToPool) {
      if (!linkedPool) {
        throw new Error("Key này không có nguồn từ Kho Keys nên không thể trả về Kho.");
      }
      if (existing.activatedAt !== null || existing.usageStatus !== "unused") {
        throw new Error(
          "Chỉ được trả về Kho đối với Key chưa từng kích hoạt và chưa gán lên máy khách hàng.",
        );
      }
    }

    const { revoked, returnedToPool } = await withOptionalDbTransaction(async () => {
      const revokedKey = await repo.revoke(id, parsed.data.reason, actorName);

      let didReturnToPool = false;
      if (parsed.data.returnToPool && linkedPool) {
        const returned = await poolRepo.returnToPoolByLicenseKeyId(id);
        didReturnToPool = returned !== null;
      }

      if (existing.contractId && existing.contractItemId) {
        await getContractRepository().adjustItemIssuedCount(
          existing.contractId,
          existing.contractItemId,
          -1,
        );
      }

      return { revoked: revokedKey, returnedToPool: didReturnToPool };
    });

    const enriched = await enrichKeys([revoked]);
    const first = enriched[0];
    if (!first) throw new Error("Không thể tải lại thông tin Key sau thu hồi.");

    return { item: first, returnedToPool };
  },
};
