import "server-only";
import {
  getContractRepository,
  getCustomerContactRepository,
  getCustomerRepository,
  getHandoverDocumentRepository,
  getLicenseKeyRepository,
  getProductRepository,
  getSupportRequestRepository,
} from "@/lib/repo-factory";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  computeEffectiveVendorStatus,
  daysUntilExpiry,
} from "@/lib/license-status";
import { buildNd30DocxBuffer } from "@/lib/nd30-docx";
import {
  ChangePortalPasswordInputSchema,
  UpdatePortalProfileInputSchema,
  type PortalDownloadHubItem,
  type PortalOverviewData,
  type PortalOverviewKeySummary,
  type PortalProfileViewData,
} from "./schema";

export const portalWorkspaceService = {
  async getPortalOverview(customerId: string): Promise<PortalOverviewData> {
    const [customer, keys, products, contracts, docs, openSupportCount] =
      await Promise.all([
        getCustomerRepository().findById(customerId),
        getLicenseKeyRepository().findAll({ customerId, isCicProvided: true }),
        getProductRepository().findAll(),
        getContractRepository().findAll(),
        getHandoverDocumentRepository().findAll({
          customerId,
          docStatus: "issued",
        }),
        getSupportRequestRepository().countOpenByCustomer(customerId),
      ]);

    if (!customer) {
      throw new Error("Không tìm thấy hồ sơ pháp nhân của đơn vị.");
    }

    const productMap = new Map(products.map((p) => [p.id, p]));
    const contractMap = new Map(contracts.map((c) => [c.id, c]));
    const now = new Date();

    const activeKeys = keys.filter((k) => k.vendorStatus !== "revoked");
    const activeContractIds = new Set<string>();
    const expiringOrExpiredKeys: PortalOverviewKeySummary[] = [];
    const unassignedKeys: PortalOverviewKeySummary[] = [];
    const productCountMap = new Map<string, number>();

    let expiringSoonCount = 0;

    for (const key of activeKeys) {
      if (key.contractId) activeContractIds.add(key.contractId);
      if (key.productId) {
        productCountMap.set(
          key.productId,
          (productCountMap.get(key.productId) ?? 0) + 1,
        );
      }

      const effectiveStatus = computeEffectiveVendorStatus(
        key.vendorStatus,
        key.expiredAt,
        now,
      );
      const daysRemaining = daysUntilExpiry(key.expiredAt, now);
      const product = key.productId ? productMap.get(key.productId) : undefined;
      const contract = key.contractId ? contractMap.get(key.contractId) : undefined;

      const summary: PortalOverviewKeySummary = {
        id: key.id,
        keyCode: key.keyCode,
        productName: product?.name ?? key.customProductName ?? "Phần mềm CIC",
        contractCode: contract?.contractCode ?? null,
        expiredAt: key.expiredAt,
        daysRemaining,
        effectiveStatus,
        pcName: key.pcName,
        endUserName: key.endUserName,
      };

      if (effectiveStatus === "expiring_soon") {
        expiringSoonCount += 1;
        expiringOrExpiredKeys.push(summary);
      } else if (effectiveStatus === "expired") {
        expiringOrExpiredKeys.push(summary);
      }

      if (!key.pcName || key.usageStatus === "unused") {
        unassignedKeys.push(summary);
      }
    }

    // Sort expiring soonest first
    expiringOrExpiredKeys.sort((a, b) => {
      const da = a.daysRemaining ?? 99999;
      const db = b.daysRemaining ?? 99999;
      return da - db;
    });

    // Build Download Hub strictly for products this customer actually owns
    const downloadHub: PortalDownloadHubItem[] = [];
    for (const [productId, keyCount] of Array.from(productCountMap.entries())) {
      const prod = productMap.get(productId);
      if (!prod) continue;
      downloadHub.push({
        productId: prod.id,
        productName: prod.name,
        vendorName: prod.vendorName,
        version: prod.version,
        keyCount,
        installerUrl: prod.installerUrl,
        guideUrl: prod.guideUrl,
        deactivationNote: prod.deactivationNote,
      });
    }

    const handoverDocs = docs.slice(0, 6).map((d) => ({
      id: d.id,
      docType: d.docType,
      docNumber: d.docNumber,
      verificationCode: d.verificationCode,
      contractCode: d.contractCodeSnapshot,
      issueDate: d.issueDate,
    }));

    return {
      customer,
      kpis: {
        activeKeysCount: activeKeys.length,
        unassignedKeysCount: unassignedKeys.length,
        expiringSoonCount,
        openSupportCount,
        activeContractsCount: activeContractIds.size,
      },
      expiringOrExpiredKeys: expiringOrExpiredKeys.slice(0, 5),
      unassignedKeys: unassignedKeys.slice(0, 5),
      downloadHub,
      handoverDocs,
    };
  },

  async getProfileView(
    contactId: string,
    customerId: string,
  ): Promise<PortalProfileViewData> {
    const contactRepo = getCustomerContactRepository();
    const [contact, customer] = await Promise.all([
      contactRepo.findById(contactId),
      getCustomerRepository().findById(customerId),
    ]);
    if (!contact || !customer || contact.customerId !== customerId) {
      throw new Error("Không tìm thấy hồ sơ tài khoản Cổng Khách hàng.");
    }

    const candidates = await contactRepo.findLoginCandidatesByEmail(contact.email);
    const matching = candidates.find((c) => c.contact.id === contact.id);

    return {
      customer,
      contact,
      hasPasswordSet: Boolean(matching?.passwordHash),
      linkedCompanyCount: new Set(candidates.map((c) => c.contact.customerId)).size,
    };
  },

  async updateOwnProfile(
    contactId: string,
    customerId: string,
    rawInput: unknown,
  ) {
    const parsed = UpdatePortalProfileInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Thông tin hồ sơ không hợp lệ.",
      );
    }

    const contactRepo = getCustomerContactRepository();
    const current = await contactRepo.findById(contactId);
    if (!current || current.customerId !== customerId) {
      throw new Error("Không tìm thấy tài khoản cần cập nhật.");
    }

    return contactRepo.update(contactId, {
      fullName: parsed.data.fullName,
      position: parsed.data.position,
      phone: parsed.data.phone,
    });
  },

  async changeOwnPassword(
    contactId: string,
    customerId: string,
    rawInput: unknown,
  ): Promise<{ syncedCompanies: number }> {
    const parsed = ChangePortalPasswordInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Thông tin đổi mật khẩu không hợp lệ.",
      );
    }

    const contactRepo = getCustomerContactRepository();
    const current = await contactRepo.findById(contactId);
    if (!current || current.customerId !== customerId) {
      throw new Error("Không tìm thấy tài khoản cần đổi mật khẩu.");
    }

    const candidates = await contactRepo.findLoginCandidatesByEmail(current.email);
    const currentRecord = candidates.find((c) => c.contact.id === contactId);
    const existingHash = currentRecord?.passwordHash ?? null;

    // `BR-4.1.4`: Verify current password if one is already set; allow direct set for OTP-only accounts
    if (existingHash) {
      if (!parsed.data.currentPassword) {
        throw new Error("Vui lòng nhập mật khẩu hiện tại để xác nhận.");
      }
      const ok = await verifyPassword(parsed.data.currentPassword, existingHash);
      if (!ok) {
        throw new Error("Mật khẩu hiện tại không chính xác.");
      }
    }

    const nextHash = await hashPassword(parsed.data.newPassword);
    await contactRepo.syncPasswordHashByEmail(current.email, nextHash);

    const uniqueCompanyCount = new Set(
      candidates.map((c) => c.contact.customerId),
    ).size;

    return { syncedCompanies: Math.max(1, uniqueCompanyCount) };
  },

  /**
   * Tenant-locked Decree 30 `.docx` download for Portal (`BR-4.1.3`):
   * Strictly enforces `doc.customerId === customerId && doc.docStatus === 'issued'`.
   */
  async buildPortalHandoverDocx(
    docId: string,
    customerId: string,
    origin: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const doc = await getHandoverDocumentRepository().findById(docId);
    if (!doc || doc.customerId !== customerId || doc.docStatus !== "issued") {
      throw new Error(
        "Không tìm thấy văn bản pháp lý hợp lệ thuộc đơn vị của bạn.",
      );
    }

    const verifyUrl = `${origin.replace(/\/+$/, "")}/verify/${encodeURIComponent(
      doc.verificationCode,
    )}`;
    const buffer = await buildNd30DocxBuffer(doc, verifyUrl);
    const safeFile = doc.docNumber.replace(/[^a-zA-Z0-9_-]+/g, "_");
    return { buffer, filename: `${safeFile}.docx` };
  },
};
