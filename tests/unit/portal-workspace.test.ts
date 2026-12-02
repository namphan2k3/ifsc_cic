import { beforeEach, describe, expect, it } from "vitest";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { computeEffectiveVendorStatus } from "@/lib/license-status";
import { buildCsvDocument, escapeCsvCell, unescapeCsvCell } from "@/lib/csv-utils";
import {
  extractPrimaryHostname,
  isCustomPortalHostname,
  portalHref,
} from "@/lib/portal-href";
import { portalWorkspaceService } from "@/features/portal-workspace/service";
import { customerContactsService } from "@/features/customer-contacts/service";

const CUST_TG = "33333333-3333-4333-8333-333333333301";
const CUST_BQLDA = "33333333-3333-4333-8333-333333333302";
const CUST_BT = "33333333-3333-4333-8333-333333333303";
const CONTACT_BAO_TG = "44444444-4444-4444-8444-444444444403"; // it.group@evnspc.vn (2 companies)
const DOC_TG_ISSUED = "77777777-7777-4777-8777-777777777701";
const DOC_BQLDA_REVOKED = "77777777-7777-4777-8777-777777777702";
const DOC_BQLDA_ISSUED = "77777777-7777-4777-8777-777777777703";

describe("Portal Workspace, Effective Status, CSV Guard & Domain Helpers (Mốc 4.1)", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetRepositoriesForTest();
  });

  it("computes unified effective vendor status for KPIs and filters (BR-4.1.5)", () => {
    const now = new Date("2026-12-01T00:00:00.000Z");
    expect(computeEffectiveVendorStatus("revoked", "2026-11-01T00:00:00.000Z", now)).toBe(
      "revoked",
    );
    expect(computeEffectiveVendorStatus("activated", "2026-11-20T00:00:00.000Z", now)).toBe(
      "expired",
    );
    expect(computeEffectiveVendorStatus("activated", "2026-12-15T00:00:00.000Z", now)).toBe(
      "expiring_soon",
    );
    expect(computeEffectiveVendorStatus("activated", "2027-06-01T00:00:00.000Z", now)).toBe(
      "activated",
    );
    expect(computeEffectiveVendorStatus("activated", null, now)).toBe("activated");
  });

  it("escapes CSV formula injection and symmetrically unescapes on round-trip import (BR-4.2.3)", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("\"'=CMD|' /C calc'!A0\"");
    expect(escapeCsvCell("+84909123456")).toBe("\"'+84909123456\"");
    expect(unescapeCsvCell("'+84909123456")).toBe("+84909123456");
    expect(unescapeCsvCell("'- Máy phòng dự án")).toBe("- Máy phòng dự án");
    expect(unescapeCsvCell("'normal text")).toBe("'normal text");

    const doc = buildCsvDocument(["SĐT", "Ghi chú"], [["+84903112233", "=SUM(A1:A2)"]]);
    expect(doc.startsWith("\uFEFF")).toBe(true);
    expect(doc).toContain("\"'+84903112233\"");
    expect(doc).toContain("\"'=SUM(A1:A2)\"");
  });

  it("normalizes multi-hop X-Forwarded-Host and builds canonical portalHref paths (Section 7 #1)", () => {
    expect(extractPrimaryHostname("qlkh.cic.com.vn:443, internal-upstream")).toBe(
      "qlkh.cic.com.vn",
    );
    expect(
      isCustomPortalHostname("QLKH.CIC.COM.VN:443, 10.0.0.1", "qlkh.cic.com.vn"),
    ).toBe(true);
    expect(isCustomPortalHostname("localhost:3088", "qlkh.cic.com.vn")).toBe(false);

    expect(portalHref("/portal/cic-keys", true)).toBe("/cic-keys");
    expect(portalHref("/portal", true)).toBe("/");
    expect(portalHref("/cic-keys", false)).toBe("/portal/cic-keys");
  });

  it("loads tenant-isolated Portal Overview and blocks cross-tenant or revoked NĐ 30 .docx download (BR-4.1.3)", async () => {
    const overview = await portalWorkspaceService.getPortalOverview(CUST_TG);
    expect(overview.kpis.activeKeysCount).toBe(3);
    expect(overview.kpis.unassignedKeysCount).toBe(1);
    expect(overview.downloadHub).toHaveLength(2); // Only enjiCAD & SketchUp (NOT Plaxis!)
    expect(overview.handoverDocs).toHaveLength(1);
    expect(overview.handoverDocs[0]?.id).toBe(DOC_TG_ISSUED);

    // Allowed: own issued document -> valid ZIP .docx buffer
    const ownDocx = await portalWorkspaceService.buildPortalHandoverDocx(
      DOC_TG_ISSUED,
      CUST_TG,
      "https://qlkh.cic.com.vn",
    );
    expect(ownDocx.buffer[0]).toBe(0x50);
    expect(ownDocx.buffer[1]).toBe(0x4b);

    // Blocked: another tenant's issued document
    await expect(
      portalWorkspaceService.buildPortalHandoverDocx(
        DOC_BQLDA_ISSUED,
        CUST_TG,
        "https://qlkh.cic.com.vn",
      ),
    ).rejects.toThrow(/Không tìm thấy văn bản/);

    // Blocked: own revoked document
    await expect(
      portalWorkspaceService.buildPortalHandoverDocx(
        DOC_BQLDA_REVOKED,
        CUST_BQLDA,
        "https://qlkh.cic.com.vn",
      ),
    ).rejects.toThrow(/Không tìm thấy văn bản/);
  });

  it("switches companies cleanly for multi-company email and syncs password across all companies (BD-07, BR-4.1.4)", async () => {
    // Switch it.group@evnspc.vn from TG -> BT
    const switched = await customerContactsService.switchCompanyForEmail(
      "it.group@evnspc.vn",
      CUST_BT,
    );
    expect(switched.customer.id).toBe(CUST_BT);

    // Block switching to unauthorized company (Ban QLDA Số 2)
    await expect(
      customerContactsService.switchCompanyForEmail("it.group@evnspc.vn", CUST_BQLDA),
    ).rejects.toThrow(/không có quyền truy cập/);

    // Change password on TG -> automatically syncs across both TG & BT
    const pwdRes = await portalWorkspaceService.changeOwnPassword(
      CONTACT_BAO_TG,
      CUST_TG,
      {
        currentPassword: "CicPortal@2026",
        newPassword: "NewSyncedPass@2026",
        confirmPassword: "NewSyncedPass@2026",
      },
    );
    expect(pwdRes.syncedCompanies).toBe(2);

    // Verify new password works when logging into PC Bình Thuận
    const authBt = await customerContactsService.authenticateByPassword({
      identifier: "it.group@evnspc.vn",
      password: "NewSyncedPass@2026",
      customerId: CUST_BT,
    });
    expect(authBt.status).toBe("authenticated");
  });
});
