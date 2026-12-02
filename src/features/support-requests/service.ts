import "server-only";
import {
  getAdminUserRepository,
  getCustomerContactRepository,
  getCustomerRepository,
  getLicenseKeyRepository,
  getProductRepository,
  getSupportRequestRepository,
} from "@/lib/repo-factory";
import type { AdminSessionPayload } from "@/lib/auth/admin-session";
import {
  canHandleSupportType,
  hasCapability,
  isCustomerVisibleInScope,
  resolveAdminPermissionProfile,
  type AdminPermissionProfile,
} from "@/lib/auth/rbac-capabilities";
import {
  AdminHandleSupportRequestInputSchema,
  CreatePortalSupportRequestInputSchema,
  DuplicateActiveTicketError,
  ForbiddenSupportActionError,
  type PortalSelectableKeyOption,
  type SupportRequest,
  type SupportRequestListItem,
} from "./schema";
import type { SupportRequestFilter } from "./repository";

function buildDefaultOldPcInfo(key: {
  pcName: string | null;
  macAddress: string | null;
  endUserName: string | null;
}): string | null {
  const parts: string[] = [];
  if (key.pcName) parts.push(key.pcName);
  if (key.macAddress) parts.push(`MAC: ${key.macAddress}`);
  if (key.endUserName) parts.push(key.endUserName);
  return parts.length > 0 ? parts.join(" · ") : null;
}

async function enrichTickets(
  tickets: SupportRequest[],
  profile?: AdminPermissionProfile,
): Promise<SupportRequestListItem[]> {
  const [customers, contacts, keys, products] = await Promise.all([
    getCustomerRepository().findAll(),
    getCustomerContactRepository().findAll(),
    getLicenseKeyRepository().findAll({ isCicProvided: true }),
    getProductRepository().findAll(),
  ]);

  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const contactMap = new Map(contacts.map((c) => [c.id, c]));
  const keyMap = new Map(keys.map((k) => [k.id, k]));
  const productMap = new Map(products.map((p) => [p.id, p]));

  return tickets.map((ticket) => {
    const customer = customerMap.get(ticket.customerId);
    const contact = ticket.contactId ? contactMap.get(ticket.contactId) : undefined;
    const key = ticket.licenseKeyId ? keyMap.get(ticket.licenseKeyId) : undefined;
    const product = key?.productId ? productMap.get(key.productId) : undefined;

    return {
      ticket,
      companyName: customer?.companyName ?? "Đơn vị không xác định",
      taxCode: customer?.taxCode ?? "—",
      leadUnit: customer?.leadUnit ?? null,
      saleOwnerName: customer?.saleOwnerName ?? null,
      saleOwnerEmail: customer?.saleOwnerEmail ?? null,
      contactName: contact?.fullName ?? null,
      contactEmail: contact?.email ?? null,
      contactPhone: contact?.phone ?? null,
      keyCode: key?.keyCode ?? null,
      productName: product?.name ?? key?.customProductName ?? null,
      deactivationNote: product?.deactivationNote ?? null,
      keyUsageStatus: key?.usageStatus ?? null,
      canHandle: profile ? canHandleSupportType(profile, ticket.requestType) : false,
    };
  });
}

async function resolveActorContext(session: AdminSessionPayload) {
  const adminUser = await getAdminUserRepository().findById(session.sub);
  return {
    email: adminUser?.email ?? null,
    unitCode: adminUser?.unitCode ?? null,
  };
}

export const supportRequestsService = {
  async listPortalTickets(customerId: string): Promise<SupportRequestListItem[]> {
    const tickets = await getSupportRequestRepository().findAll({ customerId });
    return enrichTickets(tickets);
  },

  async listPortalSelectableKeys(
    customerId: string,
  ): Promise<PortalSelectableKeyOption[]> {
    const [keys, products] = await Promise.all([
      getLicenseKeyRepository().findAll({ customerId, isCicProvided: true }),
      getProductRepository().findAll(),
    ]);
    const productMap = new Map(products.map((p) => [p.id, p]));
    return keys
      .filter((k) => k.vendorStatus !== "revoked")
      .map((k) => {
        const prod = k.productId ? productMap.get(k.productId) : undefined;
        return {
          id: k.id,
          keyCode: k.keyCode,
          productName: prod?.name ?? k.customProductName ?? "Phần mềm CIC",
          expiredAt: k.expiredAt,
          pcName: k.pcName,
          macAddress: k.macAddress,
          endUserName: k.endUserName,
          deactivationNote: prod?.deactivationNote ?? null,
        };
      });
  },

  async createPortalTicket(
    customerId: string,
    contactId: string,
    rawInput: unknown,
  ): Promise<SupportRequestListItem> {
    const parsed = CreatePortalSupportRequestInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu gửi yêu cầu hỗ trợ không hợp lệ.",
      );
    }
    const input = parsed.data;

    let oldPcInfo = input.oldPcInfo ?? null;
    if (input.licenseKeyId) {
      const key = await getLicenseKeyRepository().findById(input.licenseKeyId);
      if (
        !key ||
        key.customerId !== customerId ||
        !key.isCicProvided ||
        key.vendorStatus === "revoked"
      ) {
        throw new Error(
          "Bản quyền liên quan không hợp lệ hoặc đã bị thu hồi.",
        );
      }

      // `BR-4.4.3`: Block duplicate active ticket for the same `(licenseKeyId, requestType)`
      const existingActive = await getSupportRequestRepository().findActiveByKeyAndType(
        key.id,
        input.requestType,
      );
      if (existingActive) {
        throw new DuplicateActiveTicketError(
          existingActive.id,
          existingActive.ticketCode,
        );
      }

      if (input.requestType === "deactivate_transfer" && !oldPcInfo) {
        oldPcInfo = buildDefaultOldPcInfo(key);
      }
    }

    const created = await getSupportRequestRepository().create({
      customerId,
      contactId,
      licenseKeyId: input.licenseKeyId,
      requestType: input.requestType,
      subject: input.subject,
      description: input.description,
      oldPcInfo,
      newPcInfo: input.newPcInfo ?? null,
    });

    const [enriched] = await enrichTickets([created]);
    if (!enriched) throw new Error("Không thể tải lại yêu cầu hỗ trợ vừa tạo.");
    return enriched;
  },

  async closePortalTicket(
    id: string,
    customerId: string,
  ): Promise<SupportRequestListItem> {
    const closed = await getSupportRequestRepository().closeByPortal(id, customerId);
    const [enriched] = await enrichTickets([closed]);
    if (!enriched) throw new Error("Không thể tải lại yêu cầu sau khi đóng.");
    return enriched;
  },

  async listAdminTickets(
    session: AdminSessionPayload,
    filter?: SupportRequestFilter,
    overrideProfile?: AdminPermissionProfile,
  ): Promise<SupportRequestListItem[]> {
    const profile = resolveAdminPermissionProfile(session.role, overrideProfile);
    if (!hasCapability(profile, "support.view")) {
      throw new ForbiddenSupportActionError(
        "Tài khoản không có quyền xem danh sách yêu cầu hỗ trợ.",
      );
    }

    const [tickets, actor] = await Promise.all([
      getSupportRequestRepository().findAll(filter),
      resolveActorContext(session),
    ]);
    const enriched = await enrichTickets(tickets, profile);

    return enriched.filter((item) =>
      isCustomerVisibleInScope(profile, actor, {
        saleOwnerEmail: item.saleOwnerEmail,
        leadUnit: item.leadUnit,
      }),
    );
  },

  async handleAdminTicket(
    id: string,
    session: AdminSessionPayload,
    rawInput: unknown,
    overrideProfile?: AdminPermissionProfile,
  ): Promise<SupportRequestListItem> {
    const parsed = AdminHandleSupportRequestInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu xử lý yêu cầu không hợp lệ.",
      );
    }

    const repo = getSupportRequestRepository();
    const existing = await repo.findById(id);
    if (!existing) {
      throw new Error("Không tìm thấy yêu cầu hỗ trợ.");
    }

    const profile = resolveAdminPermissionProfile(session.role, overrideProfile);
    if (!canHandleSupportType(profile, existing.requestType)) {
      throw new ForbiddenSupportActionError(
        existing.requestType === "renewal_quote"
          ? "Tài khoản không có quyền xử lý yêu cầu Báo giá gia hạn (support.handle_renewal)."
          : "Tài khoản không có quyền xử lý yêu cầu Hỗ trợ kỹ thuật / Đổi máy (support.handle_technical).",
      );
    }

    const [customer, actor] = await Promise.all([
      getCustomerRepository().findById(existing.customerId),
      resolveActorContext(session),
    ]);
    if (
      !customer ||
      !isCustomerVisibleInScope(profile, actor, {
        saleOwnerEmail: customer.saleOwnerEmail,
        leadUnit: customer.leadUnit,
      })
    ) {
      throw new ForbiddenSupportActionError(
        "Yêu cầu hỗ trợ này nằm ngoài phạm vi phụ trách của bạn.",
      );
    }

    const input = parsed.data;
    const resolvedAt =
      input.status === "resolved"
        ? existing.resolvedAt ?? new Date().toISOString()
        : existing.resolvedAt;

    const updated = await repo.updateByAdmin(id, {
      status: input.status,
      adminReply: input.adminReply,
      handledBy: session.fullName,
      resolvedAt,
    });

    // `BR-4.4.5`: 1-click key machine-state sync for `deactivate_transfer` tickets
    if (
      existing.requestType === "deactivate_transfer" &&
      existing.licenseKeyId &&
      input.keySyncAction !== "keep"
    ) {
      await getLicenseKeyRepository().applyAdminSupportKeySync(
        existing.licenseKeyId,
        existing.customerId,
        input.keySyncAction,
        session.fullName,
      );
    }

    const [enriched] = await enrichTickets([updated], profile);
    if (!enriched) throw new Error("Không thể tải lại yêu cầu hỗ trợ sau khi xử lý.");
    return enriched;
  },
};
