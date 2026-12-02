import { beforeEach, describe, expect, it } from "vitest";
import { getLicenseKeyRepository, resetRepositoriesForTest } from "@/lib/repo-factory";
import type { AdminSessionPayload } from "@/lib/auth/admin-session";
import {
  DuplicateActiveTicketError,
  ForbiddenSupportActionError,
} from "@/features/support-requests/schema";
import { supportRequestsService } from "@/features/support-requests/service";
import { portalWorkspaceService } from "@/features/portal-workspace/service";

const CUST_TG = "33333333-3333-4333-8333-333333333301";
const CONTACT_TG = "44444444-4444-4444-8444-444444444401";
const KEY_TG_ENJI = "66666666-6666-4666-8666-666666666602"; // Already has processing `deactivate_transfer` YC-2026-0001
const KEY_TG_SKP_UNUSED = "66666666-6666-4666-8666-666666666601"; // SKP-2026-STU-44B8-1002
const TICKET_PROCESSING_TRANSFER = "88888888-8888-4888-8888-888888888801";
const TICKET_OPEN_RENEWAL = "88888888-8888-4888-8888-888888888802";

const SUPER_ADMIN: AdminSessionPayload = {
  sub: "22222222-2222-4222-8222-222222222201",
  username: "admin",
  fullName: "Phạm Quốc Hưng",
  role: "super_admin",
  exp: Math.floor(Date.now() / 1000) + 3600,
};

const SALES_TUAN: AdminSessionPayload = {
  sub: "22222222-2222-4222-8222-222222222203",
  username: "tuan.lm",
  fullName: "Lê Minh Tuấn",
  role: "sales_viewer",
  exp: Math.floor(Date.now() / 1000) + 3600,
};

describe("Support Requests 2-Way Workflow, Anti-Duplicate, Capability RBAC & Key Sync (Mốc 4.4)", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetRepositoriesForTest();
  });

  it("blocks duplicate active tickets on same (licenseKeyId, requestType) with 409 and syncs live openSupportCount on Portal Overview (BR-4.4.3)", async () => {
    const overviewBefore = await portalWorkspaceService.getPortalOverview(CUST_TG);
    expect(overviewBefore.kpis.openSupportCount).toBe(2); // YC-2026-0001 (processing) + YC-2026-0002 (open)

    // Duplicate `deactivate_transfer` on KEY_TG_ENJI while YC-2026-0001 is processing -> 409!
    await expect(
      supportRequestsService.createPortalTicket(CUST_TG, CONTACT_TG, {
        requestType: "deactivate_transfer",
        licenseKeyId: KEY_TG_ENJI,
        subject: "Gửi trùng yêu cầu đổi máy cho enjiCAD",
        description: "Thử gửi trùng yêu cầu khi yêu cầu cũ vẫn đang được xử lý.",
      }),
    ).rejects.toThrow(DuplicateActiveTicketError);

    // Different type (`activation_error`) on same key IS allowed
    const created = await supportRequestsService.createPortalTicket(CUST_TG, CONTACT_TG, {
      requestType: "activation_error",
      licenseKeyId: KEY_TG_SKP_UNUSED,
      subject: "Lỗi đăng nhập Trimble ID trên máy mới",
      description: "Kỹ sư không đăng nhập được tài khoản SketchUp qua mạng nội bộ.",
    });
    expect(created.ticket.ticketCode).toMatch(/^YC-\d{4}-\d{4}$/);
    expect(created.ticket.status).toBe("open");

    const overviewAfter = await portalWorkspaceService.getPortalOverview(CUST_TG);
    expect(overviewAfter.kpis.openSupportCount).toBe(3);

    // Portal can close an `open` ticket, reducing `openSupportCount` back to 2
    const closed = await supportRequestsService.closePortalTicket(
      created.ticket.id,
      CUST_TG,
    );
    expect(closed.ticket.status).toBe("closed");

    const overviewFinal = await portalWorkspaceService.getPortalOverview(CUST_TG);
    expect(overviewFinal.kpis.openSupportCount).toBe(2);

    // Portal CANNOT close a `processing` ticket
    await expect(
      supportRequestsService.closePortalTicket(TICKET_PROCESSING_TRANSFER, CUST_TG),
    ).rejects.toThrow(/Mới tiếp nhận hoặc Đã xử lý/);
  });

  it("enforces dynamic capability-based RBAC & Data Scope on /admin/support-requests (BR-4.4.4)", async () => {
    // Sales (`tuan.lm@cic.com.vn`) sees ONLY tickets of customers assigned to him (PC Tiền Giang & PC Bình Thuận, NOT BQLDA2)
    const salesTickets = await supportRequestsService.listAdminTickets(SALES_TUAN);
    expect(salesTickets.some((t) => t.companyName.includes("TIỀN GIANG"))).toBe(true);
    expect(salesTickets.some((t) => t.companyName.includes("BAN QUẢN LÝ DỰ ÁN"))).toBe(
      false,
    );

    const renewalRow = salesTickets.find(
      (t) => t.ticket.id === TICKET_OPEN_RENEWAL,
    );
    const transferRow = salesTickets.find(
      (t) => t.ticket.id === TICKET_PROCESSING_TRANSFER,
    );
    expect(renewalRow?.canHandle).toBe(true); // has `support.handle_renewal`
    expect(transferRow?.canHandle).toBe(false); // lacks `support.handle_technical`

    // Sales CAN handle `renewal_quote`
    const handledRenewal = await supportRequestsService.handleAdminTicket(
      TICKET_OPEN_RENEWAL,
      SALES_TUAN,
      {
        status: "resolved",
        adminReply: "Đã gửi báo giá gia hạn SketchUp Studio 12 tháng qua email.",
      },
    );
    expect(handledRenewal.ticket.status).toBe("resolved");
    expect(handledRenewal.ticket.handledBy).toBe("Lê Minh Tuấn");
    expect(handledRenewal.ticket.resolvedAt).not.toBeNull();

    // Sales CANNOT handle `deactivate_transfer` -> 403 ForbiddenSupportActionError
    await expect(
      supportRequestsService.handleAdminTicket(
        TICKET_PROCESSING_TRANSFER,
        SALES_TUAN,
        {
          status: "resolved",
          adminReply: "Thử xử lý kỹ thuật trái quyền",
        },
      ),
    ).rejects.toThrow(ForbiddenSupportActionError);
  });

  it("executes 1-click key machine-state clear_to_unused while preserving oldPcInfo history on ticket (BR-4.4.5)", async () => {
    const resolved = await supportRequestsService.handleAdminTicket(
      TICKET_PROCESSING_TRANSFER,
      SUPER_ADMIN,
      {
        status: "resolved",
        adminReply: "Đã reset kích hoạt thành công trên máy chủ Gstarsoft. Mời cài máy mới.",
        keySyncAction: "clear_to_unused",
      },
    );

    expect(resolved.ticket.status).toBe("resolved");
    expect(resolved.ticket.oldPcInfo).toContain("PC-KTS-04"); // Preserved permanently!
    expect(resolved.keyUsageStatus).toBe("unused");

    // Verify underlying license_key was cleanly wiped back to `unused`
    const keyAfter = await getLicenseKeyRepository().findById(KEY_TG_ENJI);
    expect(keyAfter?.usageStatus).toBe("unused");
    expect(keyAfter?.pcName).toBeNull();
    expect(keyAfter?.macAddress).toBeNull();
    expect(keyAfter?.endUserName).toBeNull();
  });
});
