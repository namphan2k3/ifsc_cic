import "server-only";
import {
  getContractRepository,
  getLicenseKeyRepository,
  getProductRepository,
} from "@/lib/repo-factory";
import { computeEffectiveVendorStatus } from "@/lib/license-status";
import { maskLicenseKeyForDocument } from "@/lib/nd30-format";
import { normalizeMacAddress, parseDelimitedTable } from "@/lib/csv-utils";
import { sanitizeLicenseKey } from "@/lib/erp-seam";
import type {
  LicenseKey,
  LicenseUsageStatus,
  PortalAllocationPatch,
} from "@/features/license-keys/schema";
import {
  PortalAllocationImportInputSchema,
  UpdatePortalAllocationInputSchema,
  type PortalCicKeyItem,
  type PortalImportPreviewResult,
  type PortalImportPreviewRow,
} from "./schema";

const MAX_IMPORT_ROWS = 2000;

function parseUsageStatusLabel(raw: string | undefined): LicenseUsageStatus | undefined {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  if (!v) return undefined;
  if (v === "unused" || v.includes("chưa gán") || v.includes("chưa dùng")) {
    return "unused";
  }
  if (v === "in_use" || v.includes("đang sử dụng") || v.includes("đang dùng")) {
    return "in_use";
  }
  if (v === "maintenance" || v.includes("bảo trì") || v.includes("đổi máy")) {
    return "maintenance";
  }
  return undefined;
}

function resolveColumnIndex(headers: string[], aliases: string[]): number {
  const normHeaders = headers.map((h) => h.trim().toLowerCase());
  for (let i = 0; i < normHeaders.length; i += 1) {
    const header = normHeaders[i] ?? "";
    if (aliases.some((a) => header === a || header.includes(a))) {
      return i;
    }
  }
  return -1;
}

function buildFinalAllocationPatch(
  existing: LicenseKey,
  rawPatch: {
    usageStatus?: LicenseUsageStatus;
    pcName?: string | null;
    macAddress?: string | null;
    endUserName?: string | null;
    endUserEmail?: string | null;
    endUserPhone?: string | null;
    department?: string | null;
    customerNote?: string | null;
    clearMachineInfo?: boolean;
  },
): PortalAllocationPatch {
  if (rawPatch.clearMachineInfo) {
    return {
      usageStatus: "unused",
      pcName: null,
      macAddress: null,
      endUserName: null,
      endUserEmail: null,
      endUserPhone: null,
      department: null,
      customerNote: null,
    };
  }

  const nextPcName =
    rawPatch.pcName !== undefined ? rawPatch.pcName : existing.pcName;
  const nextMac =
    rawPatch.macAddress !== undefined
      ? normalizeMacAddress(rawPatch.macAddress)
      : existing.macAddress;
  const nextEndUser =
    rawPatch.endUserName !== undefined
      ? rawPatch.endUserName
      : existing.endUserName;

  // `BR-4.2.2` Auto-infer `in_use` when filling pcName or endUserName on an `unused` key
  let nextUsageStatus = rawPatch.usageStatus ?? existing.usageStatus;
  if (
    nextUsageStatus === "unused" &&
    ((nextPcName && nextPcName.trim().length > 0) ||
      (nextEndUser && nextEndUser.trim().length > 0))
  ) {
    nextUsageStatus = "in_use";
  }

  return {
    usageStatus: nextUsageStatus,
    pcName: rawPatch.pcName !== undefined ? nextPcName : undefined,
    macAddress: rawPatch.macAddress !== undefined ? nextMac : undefined,
    endUserName: rawPatch.endUserName !== undefined ? nextEndUser : undefined,
    endUserEmail: rawPatch.endUserEmail,
    endUserPhone: rawPatch.endUserPhone,
    department: rawPatch.department,
    customerNote: rawPatch.customerNote,
  };
}

async function enrichPortalKeys(keys: LicenseKey[]): Promise<PortalCicKeyItem[]> {
  const [products, contracts] = await Promise.all([
    getProductRepository().findAll(),
    getContractRepository().findAll(),
  ]);
  const productMap = new Map(products.map((p) => [p.id, p]));
  const contractMap = new Map(contracts.map((c) => [c.id, c]));
  const now = new Date();
  const nowMs = now.getTime();

  return keys.map((key) => {
    const product = key.productId ? productMap.get(key.productId) : undefined;
    const contract = key.contractId ? contractMap.get(key.contractId) : undefined;
    const effectiveStatus = computeEffectiveVendorStatus(
      key.vendorStatus,
      key.expiredAt,
      now,
    );
    const isRevokedLocked = effectiveStatus === "revoked";
    const hasActiveCheckinLink =
      !isRevokedLocked &&
      Boolean(
        key.checkinExpiresAt && new Date(key.checkinExpiresAt).getTime() > nowMs,
      );

    return {
      id: key.id,
      // `BR-4.2.1`: Mask key code on revoked keys & lock all interactions
      keyCode: isRevokedLocked
        ? maskLicenseKeyForDocument(key.keyCode)
        : key.keyCode,
      isRevokedLocked,
      contractCode: contract?.contractCode ?? null,
      productId: key.productId,
      productName: product?.name ?? key.customProductName ?? "Phần mềm CIC",
      vendorName: product?.vendorName ?? key.customVendorName ?? "—",
      version: key.version,
      licenseTypeLabel: key.licenseTypeLabel,
      deliveryMethod: key.deliveryMethod,
      warrantyInfo: key.warrantyInfo,
      issuedAt: key.issuedAt,
      activatedAt: key.activatedAt,
      expiredAt: key.expiredAt,
      effectiveStatus,
      usageStatus: key.usageStatus,
      pcName: key.pcName,
      macAddress: key.macAddress,
      endUserName: key.endUserName,
      endUserEmail: key.endUserEmail,
      endUserPhone: key.endUserPhone,
      department: key.department,
      customerNote: key.customerNote,
      updatedByActor: key.updatedByActor,
      updatedAt: key.updatedAt,
      installerUrl: product?.installerUrl ?? null,
      guideUrl: product?.guideUrl ?? null,
      deactivationNote: product?.deactivationNote ?? null,
      hasActiveCheckinLink,
      checkinExpiresAt: isRevokedLocked ? null : key.checkinExpiresAt,
      checkinCompletedAt: key.checkinCompletedAt,
    };
  });
}

export const portalCicKeysService = {
  async listPortalCicKeys(customerId: string): Promise<PortalCicKeyItem[]> {
    const keys = await getLicenseKeyRepository().findAll({
      customerId,
      isCicProvided: true,
    });
    return enrichPortalKeys(keys);
  },

  async updateAllocation(
    id: string,
    customerId: string,
    rawInput: unknown,
    actorName: string,
  ): Promise<PortalCicKeyItem> {
    const parsed = UpdatePortalAllocationInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu phân bổ máy không hợp lệ.",
      );
    }

    const repo = getLicenseKeyRepository();
    const existing = await repo.findById(id);
    if (
      !existing ||
      existing.customerId !== customerId ||
      !existing.isCicProvided
    ) {
      throw new Error("Không tìm thấy bản quyền CIC thuộc đơn vị của bạn.");
    }
    if (existing.vendorStatus === "revoked") {
      throw new Error("Bản quyền đã thu hồi không thể chỉnh sửa phân bổ máy.");
    }

    const patch = buildFinalAllocationPatch(existing, parsed.data);
    const updated = await repo.updatePortalAllocation(
      id,
      customerId,
      patch,
      actorName,
    );
    const enriched = await enrichPortalKeys([updated]);
    const first = enriched[0];
    if (!first) throw new Error("Không thể tải lại bản ghi sau khi lưu.");
    return first;
  },

  async previewAllocationImport(
    customerId: string,
    rawInput: unknown,
  ): Promise<PortalImportPreviewResult> {
    const parsed = PortalAllocationImportInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu nhập Excel không hợp lệ.",
      );
    }

    const table = parseDelimitedTable(parsed.data.rawText);
    if (table.length < 2) {
      throw new Error(
        "Dữ liệu nhập cần có tối thiểu 1 dòng tiêu đề và 1 dòng dữ liệu bản quyền.",
      );
    }

    const headers = table[0] ?? [];
    const dataRows = table.slice(1);
    if (dataRows.length > MAX_IMPORT_ROWS) {
      throw new Error(
        `Mỗi lần nhập tối đa ${MAX_IMPORT_ROWS.toLocaleString("vi-VN")} dòng (hiện tại: ${dataRows.length} dòng).`,
      );
    }

    const keyCol = resolveColumnIndex(headers, [
      "mã key",
      "mã bản quyền",
      "key_code",
      "keycode",
      "license key",
    ]);
    if (keyCol < 0) {
      throw new Error(
        'Không tìm thấy cột "Mã Key" / "key_code" trong dòng tiêu đề. Gợi ý: Hãy xuất file Excel mẫu trực tiếp từ hệ thống.',
      );
    }

    const usageCol = resolveColumnIndex(headers, [
      "trạng thái máy",
      "trạng thái dùng",
      "usage_status",
      "phân bổ",
    ]);
    const pcCol = resolveColumnIndex(headers, ["tên máy", "pc_name", "pc name", "máy trạm"]);
    const macCol = resolveColumnIndex(headers, ["mac", "hostid", "mac_address"]);
    const userCol = resolveColumnIndex(headers, ["người dùng", "end_user_name", "họ tên"]);
    const emailCol = resolveColumnIndex(headers, ["email người dùng", "end_user_email", "email"]);
    const phoneCol = resolveColumnIndex(headers, ["sđt", "điện thoại", "end_user_phone", "phone"]);
    const deptCol = resolveColumnIndex(headers, ["phòng ban", "department", "bộ phận"]);
    const noteCol = resolveColumnIndex(headers, ["ghi chú", "customer_note", "note"]);

    const [ownedKeys, products] = await Promise.all([
      getLicenseKeyRepository().findAll({ customerId, isCicProvided: true }),
      getProductRepository().findAll(),
    ]);
    const productMap = new Map(products.map((p) => [p.id, p]));
    const activeByCanonical = new Map<string, LicenseKey>();
    for (const k of ownedKeys) {
      if (k.vendorStatus !== "revoked") {
        activeByCanonical.set(k.keyCode.trim().toUpperCase(), k);
      }
    }

    const seenInFile = new Set<string>();
    const previewRows: PortalImportPreviewRow[] = [];
    let validCount = 0;
    let duplicateInFileCount = 0;
    let notFoundOrRevokedCount = 0;
    let invalidCount = 0;

    for (let i = 0; i < dataRows.length; i += 1) {
      const cells = dataRows[i] ?? [];
      const lineNumber = i + 2;
      const sanitized = sanitizeLicenseKey(cells[keyCol] ?? "");
      const code = sanitized.cleaned;

      if (!code) {
        invalidCount += 1;
        previewRows.push({
          lineNumber,
          keyCode: "",
          matchedKeyId: null,
          productName: null,
          status: "invalid_format",
          message: "Thiếu mã License Key ở dòng này.",
          usageStatus: null,
          pcName: null,
          macAddress: null,
          endUserName: null,
          endUserEmail: null,
          endUserPhone: null,
          department: null,
          customerNote: null,
        });
        continue;
      }

      if (seenInFile.has(sanitized.canonical)) {
        duplicateInFileCount += 1;
        previewRows.push({
          lineNumber,
          keyCode: code,
          matchedKeyId: null,
          productName: null,
          status: "duplicate_in_file",
          message: "Mã Key bị trùng lặp ngay trong file nhập.",
          usageStatus: null,
          pcName: null,
          macAddress: null,
          endUserName: null,
          endUserEmail: null,
          endUserPhone: null,
          department: null,
          customerNote: null,
        });
        continue;
      }
      seenInFile.add(sanitized.canonical);

      const matched = activeByCanonical.get(sanitized.canonical);
      if (!matched) {
        notFoundOrRevokedCount += 1;
        previewRows.push({
          lineNumber,
          keyCode: code,
          matchedKeyId: null,
          productName: null,
          status: "not_found_or_revoked",
          message: "Mã Key không thuộc đơn vị đang đăng nhập hoặc đã bị thu hồi.",
          usageStatus: null,
          pcName: null,
          macAddress: null,
          endUserName: null,
          endUserEmail: null,
          endUserPhone: null,
          department: null,
          customerNote: null,
        });
        continue;
      }

      const rawEmail = emailCol >= 0 ? (cells[emailCol] ?? "").trim() : "";
      if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        invalidCount += 1;
        previewRows.push({
          lineNumber,
          keyCode: code,
          matchedKeyId: matched.id,
          productName:
            (matched.productId ? productMap.get(matched.productId)?.name : null) ??
            "Phần mềm CIC",
          status: "invalid_format",
          message: `Email "${rawEmail}" không đúng định dạng.`,
          usageStatus: null,
          pcName: null,
          macAddress: null,
          endUserName: null,
          endUserEmail: rawEmail,
          endUserPhone: null,
          department: null,
          customerNote: null,
        });
        continue;
      }

      const patch = buildFinalAllocationPatch(matched, {
        usageStatus:
          usageCol >= 0 ? parseUsageStatusLabel(cells[usageCol]) : undefined,
        pcName: pcCol >= 0 ? (cells[pcCol]?.trim() || null) : undefined,
        macAddress: macCol >= 0 ? (cells[macCol]?.trim() || null) : undefined,
        endUserName: userCol >= 0 ? (cells[userCol]?.trim() || null) : undefined,
        endUserEmail: emailCol >= 0 ? (rawEmail ? rawEmail.toLowerCase() : null) : undefined,
        endUserPhone: phoneCol >= 0 ? (cells[phoneCol]?.trim() || null) : undefined,
        department: deptCol >= 0 ? (cells[deptCol]?.trim() || null) : undefined,
        customerNote: noteCol >= 0 ? (cells[noteCol]?.trim() || null) : undefined,
      });

      validCount += 1;
      previewRows.push({
        lineNumber,
        keyCode: matched.keyCode,
        matchedKeyId: matched.id,
        productName:
          (matched.productId ? productMap.get(matched.productId)?.name : null) ??
          "Phần mềm CIC",
        status: "valid",
        message: "Sẵn sàng cập nhật (bỏ qua mọi cột gốc của CIC).",
        usageStatus: patch.usageStatus ?? matched.usageStatus,
        pcName: patch.pcName !== undefined ? patch.pcName : matched.pcName,
        macAddress: patch.macAddress !== undefined ? patch.macAddress : matched.macAddress,
        endUserName: patch.endUserName !== undefined ? patch.endUserName : matched.endUserName,
        endUserEmail:
          patch.endUserEmail !== undefined ? patch.endUserEmail : matched.endUserEmail,
        endUserPhone:
          patch.endUserPhone !== undefined ? patch.endUserPhone : matched.endUserPhone,
        department: patch.department !== undefined ? patch.department : matched.department,
        customerNote:
          patch.customerNote !== undefined ? patch.customerNote : matched.customerNote,
      });
    }

    return {
      totalRows: dataRows.length,
      validCount,
      duplicateInFileCount,
      notFoundOrRevokedCount,
      invalidCount,
      rows: previewRows,
    };
  },

  async commitAllocationImport(
    customerId: string,
    rawInput: unknown,
    actorName: string,
  ): Promise<{ updatedCount: number; skippedCount: number; items: PortalCicKeyItem[] }> {
    const preview = await this.previewAllocationImport(customerId, rawInput);
    const validRows = preview.rows.filter(
      (r) => r.status === "valid" && r.matchedKeyId !== null,
    );
    if (validRows.length === 0) {
      throw new Error("Không có dòng hợp lệ nào để cập nhật.");
    }

    const updated = await getLicenseKeyRepository().updatePortalAllocationBatch(
      customerId,
      validRows.map((row) => ({
        id: row.matchedKeyId!,
        patch: {
          usageStatus: row.usageStatus ?? "unused",
          pcName: row.pcName,
          macAddress: row.macAddress,
          endUserName: row.endUserName,
          endUserEmail: row.endUserEmail,
          endUserPhone: row.endUserPhone,
          department: row.department,
          customerNote: row.customerNote,
        },
      })),
      actorName,
    );

    const enriched = await enrichPortalKeys(updated);
    return {
      updatedCount: enriched.length,
      skippedCount: preview.totalRows - enriched.length,
      items: enriched,
    };
  },
};
