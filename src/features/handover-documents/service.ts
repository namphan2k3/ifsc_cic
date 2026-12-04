import "server-only";
import { randomBytes } from "node:crypto";
import {
  getContractRepository,
  getCustomerRepository,
  getHandoverDocumentRepository,
  getLicenseKeyRepository,
  getProductRepository,
} from "@/lib/repo-factory";
import {
  formatNd30DocNumber,
  maskLicenseKeyForDocument,
} from "@/lib/nd30-format";
import { formatLicenseValidityForDocument } from "@/lib/license-status";
import { siteConfig } from "@/config/site";
import {
  CreateHandoverDocInputSchema,
  PublicVerifyResponseSchema,
  RevokeHandoverDocInputSchema,
  type HandoverDocType,
  type HandoverDocument,
  type HandoverDocumentListItem,
  type PublicVerifyResponse,
  type SnapshotLineItem,
} from "./schema";
import type { HandoverDocFilter } from "./repository";

const VERIFY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateVerificationCode(year: number): string {
  const bytes = randomBytes(8);
  let suffix = "";
  for (let i = 0; i < 8; i += 1) {
    const byte = bytes[i] ?? 0;
    suffix += VERIFY_ALPHABET[byte % VERIFY_ALPHABET.length] ?? "A";
  }
  return `CIC-${year}-${suffix}`;
}

function formatDateShort(iso: string): string {
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function buildDefaultLegalBases(
  docType: HandoverDocType,
  companyName: string,
  contractCode: string | null,
  signedDate: string | null,
): string[] {
  const bases: string[] = [];
  if (docType === "handover_minute") {
    bases.push(
      "Căn cứ Bộ luật Dân sự số 91/2015/QH13 ngày 24 tháng 11 năm 2015 và Luật Sở hữu trí tuệ hiện hành;",
    );
  }
  if (contractCode) {
    const datePart = signedDate ? ` ký ngày ${formatDateShort(signedDate)}` : "";
    bases.push(
      `Căn cứ Hợp đồng kinh tế số ${contractCode}${datePart} giữa ${siteConfig.companyFullName} và ${companyName} về việc cung cấp bản quyền phần mềm.`,
    );
  } else {
    bases.push(
      `Căn cứ nhu cầu bàn giao và xác nhận bản quyền phần mềm chính hãng giữa ${siteConfig.companyFullName} và ${companyName}.`,
    );
  }
  return bases;
}

function enrichDocuments(
  docs: HandoverDocument[],
  allDocs: HandoverDocument[],
): HandoverDocumentListItem[] {
  const byId = new Map(allDocs.map((d) => [d.id, d]));
  // Find active replacement doc pointing to each revoked doc (`replacesDocId`)
  const replacementByOldId = new Map<string, HandoverDocument>();
  for (const candidate of allDocs) {
    if (candidate.replacesDocId && candidate.docStatus === "issued") {
      replacementByOldId.set(candidate.replacesDocId, candidate);
    }
  }

  return docs.map((doc) => {
    const replacesDoc = doc.replacesDocId ? byId.get(doc.replacesDocId) : undefined;
    const replacement = replacementByOldId.get(doc.id);
    return {
      doc,
      replacesDocNumber: replacesDoc?.docNumber ?? null,
      replacementDocNumber: replacement?.docNumber ?? null,
      replacementVerificationCode: replacement?.verificationCode ?? null,
    };
  });
}

function summarizeValidity(items: SnapshotLineItem[]): string {
  const unique = Array.from(new Set(items.map((i) => i.validityLabel).filter(Boolean)));
  if (unique.length === 0) return "Theo hợp đồng";
  if (unique.length === 1) return unique[0] ?? "Theo hợp đồng";
  return unique.slice(0, 2).join("; ");
}

export const handoverDocumentsService = {
  async listDocuments(filter?: HandoverDocFilter): Promise<HandoverDocumentListItem[]> {
    const repo = getHandoverDocumentRepository();
    const [filtered, all] = await Promise.all([repo.findAll(filter), repo.findAll()]);
    return enrichDocuments(filtered, all);
  },

  async findDocumentById(id: string): Promise<HandoverDocumentListItem | null> {
    const repo = getHandoverDocumentRepository();
    const [doc, all] = await Promise.all([repo.findById(id), repo.findAll()]);
    if (!doc) return null;
    return enrichDocuments([doc], all)[0] ?? null;
  },

  async getNextDocNumberPreview(docType: HandoverDocType, year: number): Promise<string> {
    const nextSeq = await getHandoverDocumentRepository().getNextSequenceNumber(
      year,
      docType,
    );
    return formatNd30DocNumber(
      nextSeq,
      year,
      docType === "handover_minute" ? "BBBG-CIC" : "GXN-CIC",
    );
  },

  /**
   * Returns key IDs already included in any active (`issued`) `BBBG-CIC` document
   * so the Create Document Drawer can display `(Đã lập BBBG)` badges (`Mốc 3.4`).
   */
  async getKeyIdsInActiveBbbg(): Promise<string[]> {
    const all = await getHandoverDocumentRepository().findAll({
      docType: "handover_minute",
      docStatus: "issued",
    });
    const set = new Set<string>();
    for (const doc of all) {
      for (const id of doc.licenseKeyIds) set.add(id);
    }
    return Array.from(set);
  },

  async createDocument(
    rawInput: unknown,
    actorName: string,
  ): Promise<HandoverDocumentListItem> {
    const parsed = CreateHandoverDocInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu lập văn bản không hợp lệ.");
    }
    const input = parsed.data;

    const customer = await getCustomerRepository().findById(input.customerId);
    if (!customer) throw new Error("Khách hàng được chọn không tồn tại.");

    const contract = input.contractId
      ? await getContractRepository().findById(input.contractId)
      : null;
    if (input.contractId && !contract) {
      throw new Error("Hợp đồng được chọn không tồn tại.");
    }
    if (contract && contract.customerId !== customer.id) {
      throw new Error("Hợp đồng được chọn không thuộc khách hàng này.");
    }

    const docRepo = getHandoverDocumentRepository();
    if (input.replacesDocId) {
      const oldDoc = await docRepo.findById(input.replacesDocId);
      if (!oldDoc) throw new Error("Văn bản cũ cần thay thế không tồn tại.");
      if (oldDoc.customerId !== customer.id) {
        throw new Error("Văn bản thay thế phải thuộc cùng một khách hàng.");
      }
      if (oldDoc.docStatus !== "revoked") {
        throw new Error("Chỉ được liên kết thay thế cho văn bản đã thu hồi.");
      }
    }

    // Enforce `GXN-CIC` strictly uses `summary_only` (NEVER prints real key codes!)
    const effectiveDisplayMode =
      input.docType === "usage_certificate" ? "summary_only" : input.keyDisplayMode;

    // Enforce `BBBG-CIC` strictly requires `selected_keys`
    const effectiveSource =
      input.docType === "handover_minute" ? "selected_keys" : input.snapshotSource;

    const products = await getProductRepository().findAll();
    const productMap = new Map(products.map((p) => [p.id, p]));

    const itemsSnapshot: SnapshotLineItem[] = [];
    let finalLicenseKeyIds: string[] = [];

    if (effectiveSource === "selected_keys") {
      if (input.licenseKeyIds.length === 0) {
        throw new Error(
          input.docType === "handover_minute"
            ? "Biên bản bàn giao bắt buộc chọn ít nhất 1 Key thực tế."
            : "Vui lòng chọn ít nhất 1 Key hoặc chuyển nguồn sang Danh mục Hợp đồng.",
        );
      }

      const keyRepo = getLicenseKeyRepository();
      const selectedKeys = [];
      for (const keyId of input.licenseKeyIds) {
        const found = await keyRepo.findById(keyId);
        if (!found || found.customerId !== customer.id) {
          throw new Error("Có mã Key được chọn không hợp lệ hoặc không thuộc khách hàng này.");
        }
        if (found.vendorStatus === "revoked") {
          throw new Error(
            `Không thể đưa Key đã thu hồi ("${found.keyCode}") vào văn bản pháp lý mới.`,
          );
        }
        selectedKeys.push(found);
      }

      finalLicenseKeyIds = selectedKeys.map((k) => k.id);

      if (effectiveDisplayMode === "summary_only") {
        // Group identical product/version/validity for clean summary lines
        const grouped = new Map<string, SnapshotLineItem>();
        for (const k of selectedKeys) {
          const prod = k.productId ? productMap.get(k.productId) : undefined;
          const productName = prod?.name ?? k.customProductName ?? "Phần mềm bản quyền";
          const vendorName = prod?.vendorName ?? k.customVendorName ?? "—";
          const validityLabel = formatLicenseValidityForDocument({
            expiryMode: prod?.expiryMode,
            defaultDurationMonths: prod?.defaultDurationMonths,
            vendorStatus: k.vendorStatus,
            issuedAt: k.issuedAt,
            expiredAt: k.expiredAt,
          });
          const groupKey = `${productName}|${k.version ?? ""}|${validityLabel}`;
          const existing = grouped.get(groupKey);
          if (existing) {
            existing.quantity += 1;
          } else {
            grouped.set(groupKey, {
              productName,
              vendorName,
              version: k.version,
              licenseTypeLabel: k.licenseTypeLabel,
              unitLabel: prod?.unitLabel ?? "Bộ",
              quantity: 1,
              keyDisplay: null,
              validityLabel,
              warrantyInfo: k.warrantyInfo,
            });
          }
        }
        itemsSnapshot.push(...Array.from(grouped.values()));
      } else {
        for (const k of selectedKeys) {
          const prod = k.productId ? productMap.get(k.productId) : undefined;
          itemsSnapshot.push({
            productName: prod?.name ?? k.customProductName ?? "Phần mềm bản quyền",
            vendorName: prod?.vendorName ?? k.customVendorName ?? "—",
            version: k.version,
            licenseTypeLabel: k.licenseTypeLabel,
            unitLabel: prod?.unitLabel ?? "Bộ",
            quantity: 1,
            keyDisplay:
              effectiveDisplayMode === "full"
                ? k.keyCode
                : maskLicenseKeyForDocument(k.keyCode),
            validityLabel: formatLicenseValidityForDocument({
              expiryMode: prod?.expiryMode,
              defaultDurationMonths: prod?.defaultDurationMonths,
              vendorStatus: k.vendorStatus,
              issuedAt: k.issuedAt,
              expiredAt: k.expiredAt,
            }),
            warrantyInfo: k.warrantyInfo,
          });
        }
      }
    } else {
      // `GXN-CIC` sourced directly from `contract_items` (B2G tender before keys arrive!)
      if (!contract || contract.items.length === 0) {
        throw new Error(
          "Nguồn Danh mục Hợp đồng yêu cầu chọn một Hợp đồng có ít nhất 1 dòng sản phẩm.",
        );
      }
      for (const item of contract.items) {
        const prod = item.productId ? productMap.get(item.productId) : undefined;
        itemsSnapshot.push({
          productName: item.productNameSnapshot,
          vendorName: item.vendorSupplier ?? prod?.vendorName ?? "—",
          version: item.version ?? prod?.version ?? null,
          licenseTypeLabel: null,
          unitLabel: prod?.unitLabel ?? "Bộ",
          quantity: item.quantity,
          keyDisplay: null,
          validityLabel: item.licenseDurationLabel ?? "Theo hợp đồng",
          warrantyInfo: item.warrantyInfo,
        });
      }
    }

    const issueYear = Number.parseInt(input.issueDate.slice(0, 4), 10) || new Date().getFullYear();
    const legalBasesJson =
      input.legalBases.length > 0
        ? input.legalBases
        : buildDefaultLegalBases(
            input.docType,
            customer.companyName,
            contract?.contractCode ?? null,
            contract?.signedDate ?? null,
          );

    const created = await docRepo.create({
      docType: input.docType,
      verificationCode: generateVerificationCode(issueYear),
      customerId: customer.id,
      contractId: contract?.id ?? null,
      contractCodeSnapshot: contract?.contractCode ?? null,
      contractSignedDateSnapshot: contract?.signedDate ?? null,
      issuePlace: input.issuePlace,
      issueDate: input.issueDate,
      legalBasesJson,
      senderRepName: input.senderRepName,
      senderRepTitle: input.senderRepTitle,
      senderAuthNote: input.senderAuthNote,
      receiverRepName: input.receiverRepName ?? customer.representativeName,
      receiverRepTitle: input.receiverRepTitle ?? customer.representativeTitle,
      receiverItContact: input.receiverItContact ?? customer.email,
      customerSnapshot: {
        companyName: customer.companyName,
        taxCode: customer.taxCode,
        address: customer.address,
        phone: customer.phone,
      },
      keyDisplayMode: effectiveDisplayMode,
      copiesCount: input.copiesCount,
      bilingualMode: input.bilingualMode,
      itemsSnapshot,
      licenseKeyIds: finalLicenseKeyIds,
      docStatus: "issued",
      revokedReason: null,
      revokedAt: null,
      replacesDocId: input.replacesDocId,
      createdBy: actorName,
      issueYear,
    });

    const all = await docRepo.findAll();
    const enriched = enrichDocuments([created], all)[0];
    if (!enriched) throw new Error("Không thể tải lại văn bản sau khi phát hành.");
    return enriched;
  },

  async revokeDocument(id: string, rawInput: unknown): Promise<HandoverDocumentListItem> {
    const parsed = RevokeHandoverDocInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Vui lòng nhập lý do thu hồi.");
    }
    const repo = getHandoverDocumentRepository();
    const updated = await repo.revoke(id, parsed.data.reason);
    const all = await repo.findAll();
    const enriched = enrichDocuments([updated], all)[0];
    if (!enriched) throw new Error("Không thể tải lại văn bản sau thu hồi.");
    return enriched;
  },

  /**
   * Public QR verification lookup (`ZERO SECRET LEAK`):
   * NEVER exposes `keyCode`, `keyDisplay`, `macAddress`, `pcName`, `endUserEmail`,
   * `endUserPhone`, `revokedReason`, or monetary values.
   */
  async verifyPublicByCode(code: string): Promise<PublicVerifyResponse | null> {
    const repo = getHandoverDocumentRepository();
    const doc = await repo.findByVerificationCode(code);
    if (!doc) return null;

    const all = await repo.findAll();
    const replacement = all.find(
      (candidate) => candidate.replacesDocId === doc.id && candidate.docStatus === "issued",
    );

    return PublicVerifyResponseSchema.parse({
      docStatus: doc.docStatus,
      docType: doc.docType,
      docNumber: doc.docNumber,
      verificationCode: doc.verificationCode,
      issuePlace: doc.issuePlace,
      issueDate: doc.issueDate,
      companyName: doc.customerSnapshot.companyName,
      taxCode: doc.customerSnapshot.taxCode,
      contractCode: doc.contractCodeSnapshot,
      validitySummary: summarizeValidity(doc.itemsSnapshot),
      items: doc.itemsSnapshot.map((item) => ({
        productName: item.productName,
        vendorName: item.vendorName,
        version: item.version,
        quantity: item.quantity,
        validityLabel: item.validityLabel,
      })),
      revokedAt: doc.revokedAt,
      replacementDocNumber: replacement?.docNumber ?? null,
      replacementVerificationCode: replacement?.verificationCode ?? null,
    });
  },
};
