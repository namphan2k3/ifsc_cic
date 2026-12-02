import "server-only";
import { z } from "zod";
import { getLicenseKeyRepository } from "@/lib/repo-factory";
import { computeEffectiveVendorStatus } from "@/lib/license-status";
import { parseDelimitedTable } from "@/lib/csv-utils";
import {
  parseUsageStatusLabel,
  resolveColumnIndex,
} from "@/features/portal-cic-keys/helpers";
import type {
  InternalKeyCreateEntry,
  LicenseKey,
} from "@/features/license-keys/schema";
import {
  buildKeyPcPair,
  cleanMac,
  detectSoftDuplicateKeys,
  inferInternalUsageStatus,
  INTERNAL_KEY_QUOTA_LIMIT,
  MAX_INTERNAL_IMPORT_ROWS,
  normalizeDateIso,
} from "./helpers";
import {
  CreateInternalKeyInputSchema,
  InternalKeyImportInputSchema,
  UpdateInternalKeyInputSchema,
  type InternalImportPreviewResult,
  type InternalImportPreviewRow,
  type InternalKeyMutationResult,
  type PortalInternalKeyItem,
} from "./schema";

function mapToPortalInternalItems(keys: LicenseKey[]): PortalInternalKeyItem[] {
  const now = new Date();
  const duplicatedIds = detectSoftDuplicateKeys(keys);
  return keys.map((key) => ({
    id: key.id,
    customProductName: key.customProductName ?? "Phần mềm nội bộ",
    customVendorName: key.customVendorName,
    customVendorContact: key.customVendorContact,
    keyCode: key.keyCode,
    version: key.version,
    licenseTypeLabel: key.licenseTypeLabel,
    issuedAt: key.issuedAt,
    expiredAt: key.expiredAt,
    effectiveStatus: computeEffectiveVendorStatus(key.vendorStatus, key.expiredAt, now),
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
    hasSoftDuplicateWarning: duplicatedIds.has(key.id),
  }));
}

function buildSoftDupMessage(keyCode: string, pcName: string | null): string | null {
  if (!pcName) return null;
  return `Lưu ý: Mã "${keyCode}" đã có một bản ghi khác cùng gắn máy "${pcName}" (hệ thống vẫn cho lưu hỗ trợ Volume Key / MAK).`;
}

export const portalInternalKeysService = {
  async listInternalKeys(customerId: string): Promise<{
    items: PortalInternalKeyItem[];
    quotaLimit: number;
  }> {
    const keys = await getLicenseKeyRepository().findAll({
      customerId,
      isCicProvided: false,
    });
    return {
      items: mapToPortalInternalItems(keys),
      quotaLimit: INTERNAL_KEY_QUOTA_LIMIT,
    };
  },

  async createInternalKey(
    customerId: string,
    rawInput: unknown,
    actorName: string,
  ): Promise<InternalKeyMutationResult> {
    const parsed = CreateInternalKeyInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu phần mềm tự quản lý không hợp lệ.",
      );
    }
    const repo = getLicenseKeyRepository();
    const existingList = await repo.findAll({ customerId, isCicProvided: false });
    if (existingList.length >= INTERNAL_KEY_QUOTA_LIMIT) {
      throw new Error(
        `Đơn vị đã đạt hạn mức tối đa ${INTERNAL_KEY_QUOTA_LIMIT.toLocaleString("vi-VN")} bản ghi phần mềm tự quản lý.`,
      );
    }

    const input = parsed.data;
    const pcName = input.pcName ?? null;
    const macAddress = cleanMac(input.macAddress);
    const endUserName = input.endUserName ?? null;
    const usageStatus = inferInternalUsageStatus({
      explicitStatus: input.usageStatus,
      currentStatus: "unused",
      pcName,
      macAddress,
      endUserName,
      touchedMachineFields: true,
    });

    const pair = buildKeyPcPair(input.keyCode, pcName);
    const hasSoftDup = Boolean(
      pair &&
        existingList.some(
          (k) => buildKeyPcPair(k.keyCode, k.pcName) === pair,
        ),
    );

    const [created] = await repo.createInternalKeysBatch(
      customerId,
      [
        {
          customProductName: input.customProductName,
          customVendorName: input.customVendorName ?? null,
          customVendorContact: input.customVendorContact ?? null,
          keyCode: input.keyCode,
          version: input.version ?? null,
          licenseTypeLabel: input.licenseTypeLabel ?? null,
          issuedAt: normalizeDateIso(input.issuedAt),
          expiredAt: normalizeDateIso(input.expiredAt),
          usageStatus,
          pcName,
          macAddress,
          endUserName,
          endUserEmail: input.endUserEmail ?? null,
          endUserPhone: input.endUserPhone ?? null,
          department: input.department ?? null,
          customerNote: input.customerNote ?? null,
        },
      ],
      actorName,
    );

    if (!created) throw new Error("Không thể khởi tạo bản ghi phần mềm tự quản lý.");
    const allAfter = await repo.findAll({ customerId, isCicProvided: false });
    const mapped = mapToPortalInternalItems(allAfter).find((k) => k.id === created.id);
    if (!mapped) throw new Error("Không thể tải lại bản ghi vừa tạo.");

    return {
      item: mapped,
      softDuplicateWarning: hasSoftDup ? buildSoftDupMessage(input.keyCode, pcName) : null,
    };
  },

  async updateInternalKey(
    id: string,
    customerId: string,
    rawInput: unknown,
    actorName: string,
  ): Promise<InternalKeyMutationResult> {
    const parsed = UpdateInternalKeyInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu cập nhật không hợp lệ.",
      );
    }

    const repo = getLicenseKeyRepository();
    const existing = await repo.findById(id);
    // `BR-4.4.2`: Strictly lock to `customerId === session.customerId && isCicProvided === false`
    if (!existing || existing.customerId !== customerId || existing.isCicProvided) {
      throw new Error(
        "Không tìm thấy phần mềm tự quản lý hợp lệ (bản quyền do CIC cấp không thể chỉnh sửa tại đây).",
      );
    }

    const input = parsed.data;
    const nextKeyCode = input.keyCode ?? existing.keyCode;
    const nextPcName = input.pcName !== undefined ? input.pcName : existing.pcName;
    const nextMac =
      input.macAddress !== undefined ? cleanMac(input.macAddress) : existing.macAddress;
    const nextEndUser =
      input.endUserName !== undefined ? input.endUserName : existing.endUserName;

    const usageStatus = inferInternalUsageStatus({
      explicitStatus: input.usageStatus,
      currentStatus: existing.usageStatus,
      pcName: nextPcName,
      macAddress: nextMac,
      endUserName: nextEndUser,
      touchedMachineFields:
        input.pcName !== undefined ||
        input.macAddress !== undefined ||
        input.endUserName !== undefined,
    });

    await repo.updateInternalKey(
      id,
      customerId,
      {
        customProductName: input.customProductName,
        customVendorName: input.customVendorName,
        customVendorContact: input.customVendorContact,
        keyCode: input.keyCode,
        version: input.version,
        licenseTypeLabel: input.licenseTypeLabel,
        issuedAt:
          input.issuedAt !== undefined ? normalizeDateIso(input.issuedAt) : undefined,
        expiredAt:
          input.expiredAt !== undefined ? normalizeDateIso(input.expiredAt) : undefined,
        usageStatus,
        pcName: input.pcName !== undefined ? nextPcName : undefined,
        macAddress: input.macAddress !== undefined ? nextMac : undefined,
        endUserName: input.endUserName !== undefined ? nextEndUser : undefined,
        endUserEmail: input.endUserEmail,
        endUserPhone: input.endUserPhone,
        department: input.department,
        customerNote: input.customerNote,
      },
      actorName,
    );

    const allAfter = await repo.findAll({ customerId, isCicProvided: false });
    const mapped = mapToPortalInternalItems(allAfter).find((k) => k.id === id);
    if (!mapped) throw new Error("Không thể tải lại bản ghi sau khi cập nhật.");

    return {
      item: mapped,
      softDuplicateWarning: mapped.hasSoftDuplicateWarning
        ? buildSoftDupMessage(nextKeyCode, nextPcName)
        : null,
    };
  },

  async deleteInternalKey(id: string, customerId: string): Promise<void> {
    const repo = getLicenseKeyRepository();
    const existing = await repo.findById(id);
    if (!existing || existing.customerId !== customerId || existing.isCicProvided) {
      throw new Error(
        "Không tìm thấy phần mềm tự quản lý hợp lệ (cấm xóa bản quyền do CIC cung cấp).",
      );
    }
    await repo.deleteInternalKey(id, customerId);
  },

  async previewImport(
    customerId: string,
    rawInput: unknown,
  ): Promise<InternalImportPreviewResult> {
    const parsed = InternalKeyImportInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu nhập không hợp lệ.",
      );
    }

    const table = parseDelimitedTable(parsed.data.rawText);
    if (table.length < 2) {
      throw new Error("Cần có ít nhất 01 dòng tiêu đề và 01 dòng dữ liệu.");
    }
    const headers = table[0] ?? [];
    const dataRows = table.slice(1);
    if (dataRows.length > MAX_INTERNAL_IMPORT_ROWS) {
      throw new Error(
        `Vượt quá giới hạn tối đa ${MAX_INTERNAL_IMPORT_ROWS.toLocaleString("vi-VN")} dòng mỗi lần nhập.`,
      );
    }

    const idxProduct = resolveColumnIndex(headers, ["tên phần mềm", "phần mềm", "product"]);
    const idxKey = resolveColumnIndex(headers, ["mã key", "license", "key", "tài khoản"]);
    if (idxProduct < 0 || idxKey < 0) {
      throw new Error(
        'Thiếu cột bắt buộc "Tên phần mềm" hoặc "Mã Key" trên dòng tiêu đề.',
      );
    }

    const idxVendor = resolveColumnIndex(headers, ["nhà cung cấp", "hãng", "vendor"]);
    const idxContact = resolveColumnIndex(headers, ["liên hệ", "đầu mối", "contact"]);
    const idxVersion = resolveColumnIndex(headers, ["phiên bản", "version"]);
    const idxType = resolveColumnIndex(headers, ["kiểu", "loại bản quyền", "type"]);
    const idxIssued = resolveColumnIndex(headers, ["ngày mua", "ngày cấp", "issued"]);
    const idxExpired = resolveColumnIndex(headers, ["hết hạn", "hạn sử dụng", "expired"]);
    const idxUsage = resolveColumnIndex(headers, ["trạng thái máy", "phân bổ", "usage"]);
    const idxPc = resolveColumnIndex(headers, ["tên máy", "pc", "hostname"]);
    const idxMac = resolveColumnIndex(headers, ["mac", "hostid"]);
    const idxUser = resolveColumnIndex(headers, ["người dùng", "end user"]);
    const idxEmail = resolveColumnIndex(headers, ["email"]);
    const idxPhone = resolveColumnIndex(headers, ["sđt", "điện thoại", "phone"]);
    const idxDept = resolveColumnIndex(headers, ["phòng ban", "department"]);
    const idxNote = resolveColumnIndex(headers, ["ghi chú", "note"]);

    const repo = getLicenseKeyRepository();
    const existingList = await repo.findAll({ customerId, isCicProvided: false });
    const existingPairs = new Set<string>();
    for (const item of existingList) {
      const p = buildKeyPcPair(item.keyCode, item.pcName);
      if (p) existingPairs.add(p);
    }
    const seenPairsInFile = new Set<string>();

    const rows: InternalImportPreviewRow[] = [];
    let validCount = 0;
    let softDuplicateCount = 0;
    let invalidCount = 0;

    for (let i = 0; i < dataRows.length; i += 1) {
      const cols = dataRows[i] ?? [];
      const lineNumber = i + 2;
      const cell = (idx: number) => (idx >= 0 ? (cols[idx] ?? "").trim() : "");

      const customProductName = cell(idxProduct);
      const keyCode = cell(idxKey);
      const customVendorName = cell(idxVendor) || null;
      const customVendorContact = cell(idxContact) || null;
      const version = cell(idxVersion) || null;
      const licenseTypeLabel = cell(idxType) || null;
      const rawIssued = cell(idxIssued);
      const rawExpired = cell(idxExpired);
      const pcName = cell(idxPc) || null;
      const macAddress = cleanMac(cell(idxMac));
      const endUserName = cell(idxUser) || null;
      const endUserEmail = cell(idxEmail) ? cell(idxEmail).toLowerCase() : null;
      const endUserPhone = cell(idxPhone) || null;
      const department = cell(idxDept) || null;
      const customerNote = cell(idxNote) || null;
      const explicitUsage = parseUsageStatusLabel(cell(idxUsage));
      const usageStatus = inferInternalUsageStatus({
        explicitStatus: explicitUsage,
        currentStatus: "unused",
        pcName,
        macAddress,
        endUserName,
        touchedMachineFields: true,
      });

      const issuedAt = rawIssued ? normalizeDateIso(rawIssued) : null;
      const expiredAt = rawExpired ? normalizeDateIso(rawExpired) : null;

      let errorMsg: string | null = null;
      if (!customProductName) errorMsg = "Thiếu Tên phần mềm.";
      else if (!keyCode) errorMsg = "Thiếu Mã Key / Tài khoản.";
      else if (rawIssued && !issuedAt) errorMsg = "Ngày mua sai định dạng (YYYY-MM-DD hoặc DD/MM/YYYY).";
      else if (rawExpired && !expiredAt) errorMsg = "Ngày hết hạn sai định dạng (YYYY-MM-DD hoặc DD/MM/YYYY).";
      else if (endUserEmail && !z.string().email().safeParse(endUserEmail).success) {
        errorMsg = "Email người dùng không hợp lệ.";
      }

      if (errorMsg) {
        invalidCount += 1;
        rows.push({
          lineNumber,
          customProductName,
          customVendorName,
          customVendorContact,
          keyCode,
          version,
          licenseTypeLabel,
          issuedAt,
          expiredAt,
          usageStatus,
          pcName,
          macAddress,
          endUserName,
          endUserEmail,
          endUserPhone,
          department,
          customerNote,
          status: "invalid",
          message: errorMsg,
        });
        continue;
      }

      const pair = buildKeyPcPair(keyCode, pcName);
      const isSoftDup = Boolean(
        pair && (existingPairs.has(pair) || seenPairsInFile.has(pair)),
      );
      if (pair) seenPairsInFile.add(pair);

      if (isSoftDup) {
        softDuplicateCount += 1;
        validCount += 1;
        rows.push({
          lineNumber,
          customProductName,
          customVendorName,
          customVendorContact,
          keyCode,
          version,
          licenseTypeLabel,
          issuedAt,
          expiredAt,
          usageStatus,
          pcName,
          macAddress,
          endUserName,
          endUserEmail,
          endUserPhone,
          department,
          customerNote,
          status: "valid_soft_duplicate",
          message: "Trùng mềm (Mã Key + Tên máy) — vẫn cho phép nhập.",
        });
      } else {
        validCount += 1;
        rows.push({
          lineNumber,
          customProductName,
          customVendorName,
          customVendorContact,
          keyCode,
          version,
          licenseTypeLabel,
          issuedAt,
          expiredAt,
          usageStatus,
          pcName,
          macAddress,
          endUserName,
          endUserEmail,
          endUserPhone,
          department,
          customerNote,
          status: "valid",
          message: "Hợp lệ — sẵn sàng thêm mới.",
        });
      }
    }

    const exceedsQuota = existingList.length + validCount > INTERNAL_KEY_QUOTA_LIMIT;

    return {
      currentCount: existingList.length,
      quotaLimit: INTERNAL_KEY_QUOTA_LIMIT,
      totalRows: rows.length,
      validCount,
      softDuplicateCount,
      invalidCount,
      exceedsQuota,
      rows,
    };
  },

  async commitImport(
    customerId: string,
    rawInput: unknown,
    actorName: string,
  ): Promise<{
    createdCount: number;
    skippedCount: number;
    items: PortalInternalKeyItem[];
  }> {
    const preview = await this.previewImport(customerId, rawInput);
    if (preview.exceedsQuota) {
      throw new Error(
        `Tổng số bản ghi sau khi nhập (${preview.currentCount + preview.validCount}) vượt quá hạn mức ${INTERNAL_KEY_QUOTA_LIMIT.toLocaleString("vi-VN")} bản ghi/đơn vị.`,
      );
    }
    const entries: InternalKeyCreateEntry[] = preview.rows
      .filter((r) => r.status !== "invalid")
      .map((r) => ({
        customProductName: r.customProductName,
        customVendorName: r.customVendorName,
        customVendorContact: r.customVendorContact,
        keyCode: r.keyCode,
        version: r.version,
        licenseTypeLabel: r.licenseTypeLabel,
        issuedAt: r.issuedAt,
        expiredAt: r.expiredAt,
        usageStatus: r.usageStatus,
        pcName: r.pcName,
        macAddress: r.macAddress,
        endUserName: r.endUserName,
        endUserEmail: r.endUserEmail,
        endUserPhone: r.endUserPhone,
        department: r.department,
        customerNote: r.customerNote,
      }));

    if (entries.length === 0) {
      throw new Error("Không có dòng hợp lệ nào để kết nhập.");
    }

    const repo = getLicenseKeyRepository();
    await repo.createInternalKeysBatch(customerId, entries, actorName);
    const allAfter = await repo.findAll({ customerId, isCicProvided: false });

    return {
      createdCount: entries.length,
      skippedCount: preview.invalidCount,
      items: mapToPortalInternalItems(allAfter),
    };
  },
};
