import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  filterByCustomerScope,
  isCustomerIdVisibleForAdmin,
  resolveAdminVisibleCustomerIds,
} from "@/lib/auth/admin-data-scope";
import type { AdminSessionPayload } from "@/lib/auth/admin-session";
import { licenseKeysService } from "@/features/license-keys/service";
import { getLicenseKeyRepository } from "@/lib/repo-factory";
import { GET as getVendorSyncCron } from "@/app/api/internal/jobs/sync-vendor-keys/route";
import { GET as getAlertEmailCron } from "@/app/api/internal/jobs/send-alert-emails/route";
import { loadServerEnv } from "@/lib/env";

const SUPER_ADMIN_SESSION: AdminSessionPayload = {
  sub: "22222222-2222-4222-8222-222222222201",
  username: "admin",
  fullName: "Phạm Quốc Hưng",
  role: "super_admin",
  exp: Math.floor(Date.now() / 1000) + 3600,
};

const SALES_VIEWER_SESSION: AdminSessionPayload = {
  sub: "22222222-2222-4222-8222-222222222203",
  username: "tuan.lm",
  fullName: "Lê Minh Tuấn",
  role: "sales_viewer",
  exp: Math.floor(Date.now() / 1000) + 3600,
};

const OWN_CUSTOMER_ID = "33333333-3333-4333-8333-333333333301"; // PC Tiền Giang (tuan.lm@cic.com.vn)
const OTHER_CUSTOMER_ID = "33333333-3333-4333-8333-333333333302"; // Ban QLDA Số 2 (an.nv@cic.com.vn)

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Production Hardening Guardrails", () => {
  it("enforces BD-04 data scope for sales_viewer vs super_admin", async () => {
    const adminScope = await resolveAdminVisibleCustomerIds(SUPER_ADMIN_SESSION);
    expect(adminScope).toBeNull();

    const salesScope = await resolveAdminVisibleCustomerIds(SALES_VIEWER_SESSION);
    expect(salesScope).not.toBeNull();
    expect(salesScope?.has(OWN_CUSTOMER_ID)).toBe(true);
    expect(salesScope?.has(OTHER_CUSTOMER_ID)).toBe(false);

    expect(
      await isCustomerIdVisibleForAdmin(SALES_VIEWER_SESSION, OWN_CUSTOMER_ID),
    ).toBe(true);
    expect(
      await isCustomerIdVisibleForAdmin(SALES_VIEWER_SESSION, OTHER_CUSTOMER_ID),
    ).toBe(false);

    const rows = [
      { id: "row-1", customerId: OWN_CUSTOMER_ID },
      { id: "row-2", customerId: OTHER_CUSTOMER_ID },
      { id: "row-3", customerId: null },
    ];
    const filtered = filterByCustomerScope(rows, salesScope, (r) => r.customerId);
    expect(filtered.map((r) => r.id)).toEqual(["row-1"]);
  });

  it("loads license_keys repository only once when searching customer keys", async () => {
    const repo = getLicenseKeyRepository();
    const findAllSpy = vi.spyOn(repo, "findAll");

    const results = await licenseKeysService.listCustomerKeys({
      search: "Tiền Giang",
    });

    expect(findAllSpy).toHaveBeenCalledTimes(1);
    expect(results.length).toBeGreaterThan(0);
  });

  it("supports Vercel Cron GET requests with strict CRON_SECRET Bearer auth", async () => {
    const cronSecret = loadServerEnv().CRON_SECRET;

    const unauthorizedSync = await getVendorSyncCron(
      new Request("http://localhost/api/internal/jobs/sync-vendor-keys", {
        method: "GET",
      }),
    );
    expect(unauthorizedSync.status).toBe(401);

    const unauthorizedMail = await getAlertEmailCron(
      new Request("http://localhost/api/internal/jobs/send-alert-emails", {
        method: "GET",
        headers: { authorization: "Bearer wrong-secret-token" },
      }),
    );
    expect(unauthorizedMail.status).toBe(401);

    const authorizedSync = await getVendorSyncCron(
      new Request("http://localhost/api/internal/jobs/sync-vendor-keys", {
        method: "GET",
        headers: { authorization: `Bearer ${cronSecret}` },
      }),
    );
    expect(authorizedSync.status).toBe(200);
  });

  it("declares both daily scheduled jobs in vercel.json", () => {
    const vercelConfigPath = path.resolve(process.cwd(), "vercel.json");
    const parsed = JSON.parse(readFileSync(vercelConfigPath, "utf8")) as {
      crons?: Array<{ path: string; schedule: string }>;
    };

    expect(Array.isArray(parsed.crons)).toBe(true);
    expect(parsed.crons).toEqual(
      expect.arrayContaining([
        {
          path: "/api/internal/jobs/sync-vendor-keys",
          schedule: "0 19 * * *",
        },
        {
          path: "/api/internal/jobs/send-alert-emails",
          schedule: "30 0 * * *",
        },
      ]),
    );
  });
});
