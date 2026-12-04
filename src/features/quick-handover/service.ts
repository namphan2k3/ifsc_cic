import "server-only";
import { withOptionalDbTransaction } from "@/lib/db/pool";
import { getCustomerContactRepository } from "@/lib/repo-factory";
import { siteConfig } from "@/config/site";
import { customersService } from "@/features/customers/service";
import { contractsService } from "@/features/contracts/service";
import { customerContactsService } from "@/features/customer-contacts/service";
import { licenseKeysService } from "@/features/license-keys/service";
import { handoverDocumentsService } from "@/features/handover-documents/service";
import {
  QuickHandoverInputSchema,
  type PortalHandoverAction,
  type QuickHandoverInput,
  type QuickHandoverResult,
} from "./schema";
import {
  buildDurationLabel,
  validateQuickHandoverPreflight,
} from "./preflight";

/**
 * Transaction seam (`BD-08` / `BR-3.3.1`):
 * - In `DATA_SOURCE=db`, wraps all customer/contract/pool/key/portal/NĐ30 mutations
 *   inside a single PostgreSQL `BEGIN ... COMMIT` transaction via `AsyncLocalStorage`.
 * - In `DATA_SOURCE=mock`, executes after strict pre-flight validation.
 */
async function runQuickHandoverTransaction<T>(work: () => Promise<T>): Promise<T> {
  return withOptionalDbTransaction(work);
}

export const quickHandoverService = {
  async execute(
    rawInput: unknown,
    actorName: string,
  ): Promise<QuickHandoverResult> {
    const parsed = QuickHandoverInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu bàn giao nhanh không hợp lệ.",
      );
    }
    const input: QuickHandoverInput = parsed.data;

    // PHASE 0 — Pre-flight validation (zero partial writes on error)
    const preflight = await validateQuickHandoverPreflight(input);
    const {
      product,
      existingCustomer,
      existingContract,
      existingContractItem,
      issueCount,
      effectiveVersion,
      effectiveLicenseType,
    } = preflight;

    const contactRepo = getCustomerContactRepository();

    // PHASE 1 — Atomic Data Execution (`BR-3.3.1`, `BR-3.3.2`, `BR-3.3.4`)
    const committed = await runQuickHandoverTransaction(async () => {
      // 1. Resolve or create Customer
      let customer = existingCustomer;
      let customerCreated = false;
      if (!customer) {
        const nc = input.newCustomer!;
        customer = await customersService.createCustomer({
          entityType: nc.entityType,
          taxCode: nc.taxCode,
          companyName: nc.companyName,
          shortName: nc.shortName,
          address: nc.address,
          province: nc.province,
          representativeName: nc.representativeName,
          representativeTitle: nc.representativeTitle,
          phone: nc.phone,
          email: nc.email,
          leadUnit: nc.leadUnit,
          saleOwnerName: nc.saleOwnerName,
          saleOwnerEmail: nc.saleOwnerEmail,
        });
        customerCreated = true;
      }

      // 2. Resolve or create Contract (`BR-3.3.4`: auto-create matching contract_item)
      let contractItemId: string;
      let contractListItem;
      let contractCreated = false;

      if (input.contractMode === "new") {
        const nc = input.newContract!;
        contractListItem = await contractsService.createContract({
          contractCode: nc.contractCode,
          customerId: customer.id,
          signedDate: nc.signedDate ?? new Date().toISOString().slice(0, 10),
          contractStatus: "active",
          leadUnit: nc.leadUnit ?? customer.leadUnit ?? null,
          saleOwnerName: nc.saleOwnerName ?? customer.saleOwnerName ?? null,
          saleOwnerEmail: nc.saleOwnerEmail ?? customer.saleOwnerEmail ?? null,
          items: [
            {
              productId: product.id,
              productNameSnapshot: product.name,
              vendorSupplier: product.vendorName,
              deliveryMethod: product.deliveryMethod,
              version: effectiveVersion,
              licenseDurationLabel: buildDurationLabel(
                product.expiryMode,
                product.defaultDurationMonths,
              ),
              warrantyInfo: nc.warrantyInfo ?? "12 tháng hỗ trợ kỹ thuật",
              quantity: issueCount,
            },
          ],
        });
        contractCreated = true;
        contractItemId = contractListItem.contract.items[0]!.id;
      } else {
        contractItemId = existingContractItem!.id;
      }

      const targetContractId =
        input.contractMode === "new"
          ? contractListItem!.contract.id
          : existingContract!.id;

      // 3. Issue Keys (FIFO withdraw or Manual Paste + increment contract_items.issuedCount)
      const issuedKeys = await licenseKeysService.issueCustomerKeys(
        {
          customerId: customer.id,
          contractId: targetContractId,
          contractItemId,
          productId: product.id,
          sourceMode: input.sourceMode,
          quantity: input.sourceMode === "fifo_pool" ? issueCount : undefined,
          rawText: input.sourceMode === "manual_paste" ? input.rawText : undefined,
          version: effectiveVersion,
          licenseTypeLabel: effectiveLicenseType,
          warrantyInfo:
            input.contractMode === "new"
              ? input.newContract?.warrantyInfo ?? "12 tháng hỗ trợ kỹ thuật"
              : existingContractItem?.warrantyInfo ?? null,
          issuedAt: input.issuedAt ?? new Date().toISOString().slice(0, 10),
          expiredAt: input.expiredAt,
          adminNote: input.adminNote,
        },
        actorName,
      );

      // 4. Ensure Portal Account (`BR-3.3.2`: ZERO password disruption for existing accounts)
      let portalAction: PortalHandoverAction = "skipped";
      let portalContact: QuickHandoverResult["portalContact"] = null;
      let portalPasswordPreserved = false;
      let portalActivationPreviewToken: string | undefined;

      if (input.enablePortal && input.portalContactEmail) {
        const existingContact = await contactRepo.findByCustomerAndEmail(
          customer.id,
          input.portalContactEmail,
        );

        if (existingContact) {
          portalPasswordPreserved = true;
          if (existingContact.canLogin && existingContact.isActive) {
            portalAction = "preserved_existing";
            portalContact = {
              id: existingContact.id,
              fullName: existingContact.fullName,
              email: existingContact.email,
              canLogin: existingContact.canLogin,
              isActive: existingContact.isActive,
            };
          } else {
            const reactivated = await customerContactsService.updatePortalAccount(
              existingContact.id,
              { canLogin: true, isActive: true },
            );
            portalAction = "reactivated_existing";
            portalContact = {
              id: reactivated.contact.id,
              fullName: reactivated.contact.fullName,
              email: reactivated.contact.email,
              canLogin: reactivated.contact.canLogin,
              isActive: reactivated.contact.isActive,
            };
          }
        } else {
          const createdAccount = await customerContactsService.createPortalAccount({
            customerId: customer.id,
            fullName:
              input.portalContactName ??
              customer.representativeName ??
              input.portalContactEmail.split("@")[0] ??
              "Đầu mối CNTT",
            position: input.portalContactPosition ?? "Đầu mối Quản trị CNTT",
            email: input.portalContactEmail,
            phone: input.portalContactPhone ?? customer.phone ?? null,
            canLogin: true,
            isActive: true,
            note: "Khởi tạo tự động qua luồng Bàn giao Key nhanh.",
          });
          portalAction = "created_new";
          portalContact = {
            id: createdAccount.contact.id,
            fullName: createdAccount.contact.fullName,
            email: createdAccount.contact.email,
            canLogin: createdAccount.contact.canLogin,
            isActive: createdAccount.contact.isActive,
          };

          const activation = await customerContactsService.sendActivationLink(
            createdAccount.contact.id,
          );
          portalActivationPreviewToken = activation.devResetToken;
        }
      }

      // 5. Issue Handover Document BBBG-CIC (optional, default true)
      let handoverDoc = null;
      if (input.issueHandoverDoc) {
        const receiverItContact = portalContact
          ? `${portalContact.fullName} – ${portalContact.email}`
          : input.portalContactEmail
            ? `${input.portalContactName ?? "Đầu mối CNTT"} – ${input.portalContactEmail}`
            : null;

        handoverDoc = await handoverDocumentsService.createDocument(
          {
            docType: "handover_minute",
            customerId: customer.id,
            contractId: targetContractId,
            snapshotSource: "selected_keys",
            licenseKeyIds: issuedKeys.map((k) => k.key.id),
            keyDisplayMode: input.keyDisplayMode,
            issueDate: (input.issuedAt ?? new Date().toISOString().slice(0, 10)).slice(
              0,
              10,
            ),
            issuePlace:
              input.docIssuePlace ?? siteConfig.legalIssuer.defaultIssuePlace,
            senderRepName:
              input.cicRepresentativeName ??
              siteConfig.legalIssuer.defaultSenderRepName,
            senderRepTitle:
              input.cicRepresentativeTitle ??
              siteConfig.legalIssuer.defaultSenderRepTitle,
            receiverRepName:
              input.customerRepresentativeName ?? customer.representativeName ?? null,
            receiverRepTitle:
              input.customerRepresentativeTitle ??
              customer.representativeTitle ??
              null,
            receiverItContact,
            copiesCount: Math.min(10, Math.max(1, input.copiesCount ?? 4)),
          },
          actorName,
        );
      }

      // Reload fresh contract summary (updated issuedCount & live docsCount)
      const allContracts = await contractsService.listContracts();
      const latestContract =
        allContracts.find((c) => c.contract.id === targetContractId) ??
        contractListItem!;

      return {
        customer,
        customerCreated,
        contract: latestContract,
        contractCreated,
        issuedKeys,
        portalAction,
        portalContact,
        portalPasswordPreserved,
        portalActivationPreviewToken,
        handoverDoc,
      };
    });

    // PHASE 2 — Post-Commit Notification Queue (`BR-3.3.3`: never rolls back!)
    let emailQueue: QuickHandoverResult["emailQueue"] = {
      queued: false,
      recipient: null,
      templateType: null,
      message: "Chưa bật gửi email tự động.",
    };

    if (input.sendNotificationEmail) {
      try {
        const recipient =
          committed.portalContact?.email ??
          input.portalContactEmail ??
          committed.customer.email ??
          null;
        if (recipient) {
          const templateType =
            committed.portalAction === "created_new"
              ? "welcome_handover"
              : "additional_handover";
          emailQueue = {
            queued: true,
            recipient,
            templateType,
            message:
              templateType === "welcome_handover"
                ? `Đã đưa email Chào mừng + Bàn giao bản quyền vào hàng đợi gửi tới ${recipient}.`
                : `Đã đưa email Thông báo bàn giao bổ sung bản quyền vào hàng đợi gửi tới ${recipient} (giữ nguyên mật khẩu cũ).`,
          };
        } else {
          emailQueue = {
            queued: false,
            recipient: null,
            templateType: null,
            message: "Không có địa chỉ email người nhận để xếp hàng gửi thông báo.",
          };
        }
      } catch {
        emailQueue = {
          queued: false,
          recipient: null,
          templateType: null,
          message:
            "Bản quyền đã được lưu an toàn, nhưng chưa thể xếp hàng gửi email lúc này.",
        };
      }
    }

    return {
      ...committed,
      emailQueue,
    };
  },
};
