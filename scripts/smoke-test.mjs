#!/usr/bin/env node
/**
 * CI-05 / CI-10: Static Route Contract & Post-Deploy Live HTTP Smoke Test
 * - Verifies all critical Admin, Portal, API routes and isolated `cic_license` SQL migration exist.
 * - Optionally verifies live HTTP responses when SMOKE_BASE_URL is provided.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const CRITICAL_APP_ROUTES = [
  "src/app/page.tsx",
  "src/app/admin/(auth)/login/page.tsx",
  "src/app/admin/(protected)/layout.tsx",
  "src/app/admin/(protected)/page.tsx",
  "src/app/admin/(protected)/users/page.tsx",
  "src/app/admin/(protected)/catalogs/page.tsx",
  "src/app/admin/(protected)/products/page.tsx",
  "src/app/admin/(protected)/customers/page.tsx",
  "src/app/admin/(protected)/portal-accounts/page.tsx",
  "src/app/admin/(protected)/contracts/page.tsx",
  "src/app/admin/(protected)/key-pool/page.tsx",
  "src/app/admin/(protected)/customer-keys/page.tsx",
  "src/app/admin/(protected)/handover-docs/page.tsx",
  "src/app/admin/(protected)/support-requests/page.tsx",
  "src/app/admin/(protected)/email-templates/page.tsx",
  "src/app/admin/(protected)/alert-rules/page.tsx",
  "src/app/admin/(protected)/email-logs/page.tsx",
  "src/app/admin/(protected)/integrations/page.tsx",
  "src/app/admin/(protected)/audit-logs/page.tsx",
  "src/app/verify/[code]/page.tsx",
  "src/app/checkin/[token]/page.tsx",
  "src/middleware.ts",
  "src/app/portal/(auth)/login/page.tsx",
  "src/app/portal/(auth)/forgot-password/page.tsx",
  "src/app/portal/(auth)/reset-password/page.tsx",
  "src/app/portal/(protected)/layout.tsx",
  "src/app/portal/(protected)/page.tsx",
  "src/app/portal/(protected)/cic-keys/page.tsx",
  "src/app/portal/(protected)/internal-keys/page.tsx",
  "src/app/portal/(protected)/support/page.tsx",
  "src/app/portal/(protected)/profile/page.tsx",
];

const CRITICAL_API_ROUTES = [
  "src/app/api/health/route.ts",
  "src/app/api/admin/auth/login/route.ts",
  "src/app/api/admin/auth/logout/route.ts",
  "src/app/api/admin/users/route.ts",
  "src/app/api/admin/users/[id]/route.ts",
  "src/app/api/admin/catalogs/route.ts",
  "src/app/api/admin/catalogs/[id]/route.ts",
  "src/app/api/admin/products/route.ts",
  "src/app/api/admin/products/[id]/route.ts",
  "src/app/api/admin/customers/route.ts",
  "src/app/api/admin/customers/[id]/route.ts",
  "src/app/api/admin/customers/lookup-mst/route.ts",
  "src/app/api/admin/portal-accounts/route.ts",
  "src/app/api/admin/portal-accounts/[id]/route.ts",
  "src/app/api/admin/contracts/route.ts",
  "src/app/api/admin/contracts/[id]/route.ts",
  "src/app/api/admin/key-pool/route.ts",
  "src/app/api/admin/key-pool/preview/route.ts",
  "src/app/api/admin/key-pool/commit/route.ts",
  "src/app/api/admin/key-pool/[id]/route.ts",
  "src/app/api/admin/customer-keys/route.ts",
  "src/app/api/admin/customer-keys/[id]/route.ts",
  "src/app/api/admin/customer-keys/[id]/revoke/route.ts",
  "src/app/api/admin/quick-handover/route.ts",
  "src/app/api/admin/handover-docs/route.ts",
  "src/app/api/admin/handover-docs/[id]/revoke/route.ts",
  "src/app/api/admin/handover-docs/[id]/docx/route.ts",
  "src/app/api/public/verify/[code]/route.ts",
  "src/app/api/portal/auth/login/route.ts",
  "src/app/api/portal/auth/logout/route.ts",
  "src/app/api/portal/auth/switch-company/route.ts",
  "src/app/api/portal/auth/otp-request/route.ts",
  "src/app/api/portal/auth/otp-verify/route.ts",
  "src/app/api/portal/auth/forgot-password/route.ts",
  "src/app/api/portal/auth/reset-password/route.ts",
  "src/app/api/portal/profile/route.ts",
  "src/app/api/portal/profile/change-password/route.ts",
  "src/app/api/portal/handover-docs/[id]/docx/route.ts",
  "src/app/api/portal/cic-keys/route.ts",
  "src/app/api/portal/cic-keys/[id]/route.ts",
  "src/app/api/portal/cic-keys/import-preview/route.ts",
  "src/app/api/portal/cic-keys/import-commit/route.ts",
  "src/app/api/portal/cic-keys/[id]/checkin-link/route.ts",
  "src/app/api/portal/cic-keys/checkin-links/batch/route.ts",
  "src/app/api/public/checkin/[token]/route.ts",
  "src/app/api/portal/internal-keys/route.ts",
  "src/app/api/portal/internal-keys/[id]/route.ts",
  "src/app/api/portal/internal-keys/import-preview/route.ts",
  "src/app/api/portal/internal-keys/import-commit/route.ts",
  "src/app/api/portal/support/route.ts",
  "src/app/api/portal/support/[id]/close/route.ts",
  "src/app/api/admin/support-requests/route.ts",
  "src/app/api/admin/support-requests/[id]/route.ts",
  "src/app/api/admin/dashboard/route.ts",
  "src/app/api/admin/customer-keys/[id]/check-logs/route.ts",
  "src/app/api/admin/customer-keys/[id]/check-vendor/route.ts",
  "src/app/api/admin/key-pool/[id]/check-vendor/route.ts",
  "src/app/api/admin/integrations/vendor-api/route.ts",
  "src/app/api/admin/integrations/run-vendor-sync/route.ts",
  "src/app/api/admin/integrations/sync-logs/[id]/route.ts",
  "src/app/api/internal/jobs/sync-vendor-keys/route.ts",
  "src/app/api/internal/jobs/send-alert-emails/route.ts",
  "src/app/api/admin/email-templates/route.ts",
  "src/app/api/admin/email-templates/[id]/route.ts",
  "src/app/api/admin/email-templates/[id]/reset/route.ts",
  "src/app/api/admin/email-templates/[id]/send-test/route.ts",
  "src/app/api/admin/alert-rules/route.ts",
  "src/app/api/admin/alert-rules/[id]/route.ts",
  "src/app/api/admin/alert-rules/dry-run/route.ts",
  "src/app/api/admin/alert-rules/execute/route.ts",
  "src/app/api/admin/email-logs/route.ts",
  "src/app/api/admin/email-logs/[id]/resend/route.ts",
  "src/app/api/admin/email-logs/retry-all-failed/route.ts",
  "src/app/api/admin/integrations/route.ts",
  "src/app/api/admin/integrations/smtp/route.ts",
  "src/app/api/admin/integrations/smtp/test/route.ts",
  "src/app/api/admin/integrations/vendor-api/test/route.ts",
  "src/app/api/admin/integrations/cic-erp/route.ts",
  "src/app/api/admin/integrations/sync-logs/route.ts",
  "src/app/api/admin/audit-logs/route.ts",
  "src/app/api/admin/audit-logs/export/route.ts",
];

export async function runLiveHttpSmokeChecks(baseUrl) {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const endpoints = [
    { path: "/api/health", expectedStatuses: [200] },
    { path: "/", expectedStatuses: [302, 307, 308] },
    { path: "/portal/login", expectedStatuses: [200] },
    { path: "/portal/forgot-password", expectedStatuses: [200] },
    { path: "/admin/login", expectedStatuses: [200] },
    { path: "/admin", expectedStatuses: [302, 307, 308] },
    { path: "/portal", expectedStatuses: [302, 307, 308] },
    { path: "/api/admin/users", expectedStatuses: [401] },
  ];

  const failures = [];
  for (const ep of endpoints) {
    const url = `${cleanBase}${ep.path}`;
    try {
      const res = await fetch(url, { redirect: "manual" });
      if (!ep.expectedStatuses.includes(res.status)) {
        failures.push(
          `${ep.path} trả về HTTP ${res.status} (kỳ vọng: ${ep.expectedStatuses.join("/")})`,
        );
      }
    } catch (err) {
      failures.push(
        `${ep.path} lỗi kết nối: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  return {
    passed: failures.length === 0,
    checkedCount: endpoints.length,
    failures,
  };
}

export function runStaticBuildAndRouteSmokeChecks(rootDir = ROOT_DIR) {
  const failures = [];

  for (const rel of [...CRITICAL_APP_ROUTES, ...CRITICAL_API_ROUTES]) {
    const full = path.join(rootDir, rel);
    if (!fs.existsSync(full)) {
      failures.push(`Thiếu route trọng yếu: ${rel}`);
    }
  }

  const migrationPath = path.join(
    rootDir,
    "supabase/migrations/0001_init_cic_license_schema.sql",
  );
  if (!fs.existsSync(migrationPath) || fs.statSync(migrationPath).size < 1024) {
    failures.push("Tệp migration nền tảng cic_license bị thiếu hoặc rỗng.");
  }

  return {
    passed: failures.length === 0,
    checkedCount: CRITICAL_APP_ROUTES.length + CRITICAL_API_ROUTES.length + 1,
    failures,
  };
}

async function main() {
  const staticCheck = runStaticBuildAndRouteSmokeChecks(ROOT_DIR);
  if (!staticCheck.passed) {
    console.error("[Smoke Test] Static route check FAILED:");
    for (const f of staticCheck.failures) {
      console.error(`  - ${f}`);
    }
    process.exit(1);
  }
  console.log(
    `[Smoke Test] Static route & contract verification PASSED (${staticCheck.checkedCount} checks).`,
  );

  const liveBaseUrl = process.env.SMOKE_BASE_URL?.trim();
  if (liveBaseUrl) {
    console.log(`[Smoke Test] Running live HTTP smoke checks against ${liveBaseUrl} ...`);
    const liveResult = await runLiveHttpSmokeChecks(liveBaseUrl);
    if (!liveResult.passed) {
      console.error("[Smoke Test] Live HTTP smoke check FAILED:");
      for (const f of liveResult.failures) {
        console.error(`  - ${f}`);
      }
      process.exit(1);
    }
    console.log(
      `[Smoke Test] Live HTTP smoke verification PASSED (${liveResult.checkedCount} endpoints).`,
    );
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error("[Smoke Test] Unexpected error:", err);
    process.exit(1);
  });
}
