import { beforeEach, describe, expect, it } from "vitest";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { adminDashboardService } from "@/features/admin-dashboard/service";
import type { AdminSessionPayload } from "@/lib/auth/admin-session";

const FIXED_NOW = new Date("2026-12-02T04:00:00.000Z");

const SUPER_ADMIN_SESSION: AdminSessionPayload = {
  sub: "22222222-2222-4222-8222-222222222201",
  username: "admin",
  fullName: "Phạm Quốc Hưng",
  role: "super_admin",
  exp: 1900000000,
};

const SALES_VIEWER_SESSION: AdminSessionPayload = {
  sub: "22222222-2222-4222-8222-222222222203",
  username: "tuan.lm",
  fullName: "Lê Minh Tuấn",
  role: "sales_viewer",
  exp: 1900000000,
};

describe("adminDashboardService — Phase 5.1 Executive Dashboard", () => {
  beforeEach(() => {
    resetRepositoriesForTest();
  });

  it("computes global KPIs, BD-16 6-state lifecycle strip, 15-month trend, and Donut distribution for super_admin", async () => {
    const data = await adminDashboardService.getDashboardOverview(
      SUPER_ADMIN_SESSION,
      FIXED_NOW,
    );

    expect(data.dataScope).toBe("all");
    expect(data.kpis.canNavigateKeyPool).toBe(true);

    // Seed has 7 CIC keys: 4 activated, 1 expiring_soon, 1 expired, 1 revoked + 3 self-managed
    expect(data.kpis.activeCicKeysCount).toBe(6);
    expect(data.kpis.expiringSoonCount).toBe(1);
    expect(data.kpis.expiredCount).toBe(1);
    expect(data.kpis.activeCustomersCount).toBe(3);

    expect(data.lifecycle).toEqual({
      awaitingVendorActivation: 0,
      valid: 4,
      expiringSoon: 1,
      expired: 1,
      revoked: 1,
      customerSelfManaged: 3,
    });

    // 12 past months ending 12/26 + 3 forecast months (01/27, 02/27, 03/27)
    expect(data.monthlySeries).toHaveLength(15);
    expect(data.monthlySeries.filter((p) => p.isForecast)).toHaveLength(3);
    expect(data.monthlySeries[11]?.monthKey).toBe("2026-12");
    expect(data.monthlySeries[14]?.monthKey).toBe("2027-03");

    // Product distribution sums to total active CIC keys
    const donutSum = data.productDistribution.reduce((acc, s) => acc + s.count, 0);
    expect(donutSum).toBe(data.productDistributionTotal);
    expect(data.productDistributionTotal).toBe(6);

    // Expiring/expired action list puts soonest expiring_soon first, then expired
    expect(data.expiringKeys).toHaveLength(2);
    expect(data.expiringKeys[0]?.keyCode).toBe("SKP-2025-STU-22C9-5501");
    expect(data.expiringKeys[0]?.effectiveStatus).toBe("expiring_soon");
    expect(data.expiringKeys[1]?.keyCode).toBe("ENJI-2025-DEMO-0001");
    expect(data.expiringKeys[1]?.effectiveStatus).toBe("expired");
  });

  it("enforces strict Data Scope (BD-04 / BR-5.1.1) and read-only Key Pool card for sales_viewer", async () => {
    const data = await adminDashboardService.getDashboardOverview(
      SALES_VIEWER_SESSION,
      FIXED_NOW,
    );

    expect(data.dataScope).toBe("own");
    // sales_viewer keeps 5-col card symmetry with read-only Key Pool (no 403 link)
    expect(data.kpis.canNavigateKeyPool).toBe(false);

    // tuan.lm owns PC Tiền Giang & PC Bình Thuận (2 customers), NOT Ban QLDA Số 2 (an.nv)
    expect(data.kpis.activeCustomersCount).toBe(2);
    // Excludes the 2 PLAXIS keys of Ban QLDA Số 2: 6 - 2 = 4 active CIC keys
    expect(data.kpis.activeCicKeysCount).toBe(4);
    expect(data.lifecycle.valid).toBe(2);
    expect(data.lifecycle.expiringSoon).toBe(1);
    expect(data.lifecycle.expired).toBe(1);
    expect(data.lifecycle.revoked).toBe(1);
    expect(data.lifecycle.customerSelfManaged).toBe(3);

    // Product distribution must NOT leak PLAXIS 2D from out-of-scope customer
    const productCodes = data.productDistribution.map((s) => s.productCode);
    expect(productCodes).not.toContain("PLX2D-2025");

    // Open support tickets must NOT include tickets from Ban QLDA Số 2
    const ticketCompanies = data.openTickets.map((t) => t.companyName);
    for (const company of ticketCompanies) {
      expect(company).not.toContain("BAN QUẢN LÝ DỰ ÁN");
    }
  });
});
