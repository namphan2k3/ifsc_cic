import { describe, it, expect, beforeEach } from "vitest";
import { loadServerEnv } from "@/lib/env";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  requireAdminSession,
} from "@/lib/auth/admin-session";
import {
  PORTAL_SESSION_COOKIE,
  PORTAL_TENANT_HEADER,
  PortalTenantConflictError,
  createPortalSessionToken,
  requirePortalSession,
} from "@/lib/auth/portal-session";
import { customerContactsService } from "@/features/customer-contacts/service";
import { adminUsersService } from "@/features/admin-users/service";
import {
  resetAuthRateLimitForTest,
} from "@/lib/auth/login-rate-limit";
import { POST as adminLoginPost } from "@/app/api/admin/auth/login/route";
import { POST as portalOtpRequestPost } from "@/app/api/portal/auth/otp-request/route";

const SEED_ADMIN_VIEWER_ID = "22222222-2222-4222-8222-222222222203"; // tuan.lm (sales_viewer)
const SEED_CONTACT_TG = "44444444-4444-4444-8444-444444444401";
const SEED_CUST_TG = "33333333-3333-4333-8333-333333333301";
const SEED_CUST_BT = "33333333-3333-4333-8333-333333333303";

describe("Security Guards: Fail-Fast Env, Dual Session Isolation & Live Revocation", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetRepositoriesForTest();
    resetAuthRateLimitForTest();
  });

  it("fails fast if production environment attempts to run with DATA_SOURCE=mock or dev secrets", () => {
    expect(() =>
      loadServerEnv({
        NODE_ENV: "production",
        DATA_SOURCE: "mock",
      }),
    ).toThrow(/DATA_SOURCE=db/);
  });

  it("prevents cross-use between Admin session tokens and Customer Portal session tokens", async () => {
    const portalToken = createPortalSessionToken({
      sub: SEED_CONTACT_TG,
      customerId: SEED_CUST_TG,
      email: "it.admin@pctiengiang.vn",
      username: "pctiengiang",
      fullName: "Phạm Hoàng Nam",
      companyName: "CÔNG TY ĐIỆN LỰC TIỀN GIANG",
    });

    const forgedAdminReq = new Request("http://localhost:3000/api/admin/products", {
      headers: { cookie: `${ADMIN_SESSION_COOKIE}=${portalToken}` },
    });
    await expect(requireAdminSession(forgedAdminReq)).rejects.toThrow();

    const validPortalReq = new Request("http://localhost:3000/api/portal/profile", {
      headers: { cookie: `${PORTAL_SESSION_COOKIE}=${portalToken}` },
    });
    const portalSession = await requirePortalSession(validPortalReq);
    expect(portalSession.customerId).toBe(SEED_CUST_TG);
    expect(portalSession.email).toBe("it.admin@pctiengiang.vn");

    const viewerToken = createAdminSessionToken({
      sub: SEED_ADMIN_VIEWER_ID,
      username: "tuan.lm",
      fullName: "Lê Minh Tuấn",
      role: "sales_viewer",
    });
    const viewerWriteReq = new Request("http://localhost:3000/api/admin/products", {
      headers: { cookie: `${ADMIN_SESSION_COOKIE}=${viewerToken}` },
    });
    await expect(
      requireAdminSession(viewerWriteReq, ["super_admin", "license_operator"]),
    ).rejects.toThrow(/không đủ quyền/);

    // Live revocation for Admin: locking staff rejects existing valid cookie immediately
    await adminUsersService.updateUser(SEED_ADMIN_VIEWER_ID, { isActive: false });
    await expect(
      requireAdminSession(viewerWriteReq, ["super_admin", "license_operator", "sales_viewer"]),
    ).rejects.toThrow(/bị khóa/);
  });

  it("locks out password brute-force attacks with 429 and limits OTP requests per IP", async () => {
    for (let i = 0; i < 5; i += 1) {
      const badRes = await adminLoginPost(
        new Request("http://localhost:3000/api/admin/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "203.0.113.77",
          },
          body: JSON.stringify({
            identifier: "hung.pq@cic.com.vn",
            password: `WrongPass#${i}`,
          }),
        }),
      );
      expect(badRes.status).toBe(401);
    }

    // 6th attempt even with right password MUST be blocked with 429 Too Many Requests
    const lockedRes = await adminLoginPost(
      new Request("http://localhost:3000/api/admin/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "203.0.113.77",
        },
        body: JSON.stringify({
          identifier: "hung.pq@cic.com.vn",
          password: "CicAdmin@2026",
        }),
      }),
    );
    expect(lockedRes.status).toBe(429);
    expect(Number(lockedRes.headers.get("retry-after"))).toBeGreaterThan(0);

    // Portal OTP request limit: 5 requests / 15 min / IP
    for (let i = 0; i < 5; i += 1) {
      const otpRes = await portalOtpRequestPost(
        new Request("http://localhost:3000/api/portal/auth/otp-request", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "198.51.100.42",
          },
          body: JSON.stringify({ email: `nobody-${i}@example.vn` }),
        }),
      );
      expect(otpRes.status).toBe(200);
    }
    const otpBlocked = await portalOtpRequestPost(
      new Request("http://localhost:3000/api/portal/auth/otp-request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.42",
        },
        body: JSON.stringify({ email: "nobody-6@example.vn" }),
      }),
    );
    expect(otpBlocked.status).toBe(429);
  });

  it("enforces live revocation (BR-4.1.1) and 409 Multi-Tab Tenant Guard (BR-4.1.2)", async () => {
    const portalToken = createPortalSessionToken({
      sub: SEED_CONTACT_TG,
      customerId: SEED_CUST_TG,
      email: "it.admin@pctiengiang.vn",
      username: "pctiengiang",
      fullName: "Phạm Hoàng Nam",
      companyName: "CÔNG TY ĐIỆN LỰC TIỀN GIANG",
    });

    // Multi-tab tenant header mismatch on PATCH -> 409 Conflict
    const crossTabReq = new Request("http://localhost:3000/api/portal/profile", {
      method: "PATCH",
      headers: {
        cookie: `${PORTAL_SESSION_COOKIE}=${portalToken}`,
        [PORTAL_TENANT_HEADER]: SEED_CUST_BT,
      },
    });
    await expect(requirePortalSession(crossTabReq)).rejects.toBeInstanceOf(
      PortalTenantConflictError,
    );

    // Admin locks the contact -> existing valid HMAC cookie MUST be rejected immediately!
    await customerContactsService.updatePortalAccount(SEED_CONTACT_TG, {
      isActive: false,
    });
    const revokedReq = new Request("http://localhost:3000/api/portal/profile", {
      headers: { cookie: `${PORTAL_SESSION_COOKIE}=${portalToken}` },
    });
    await expect(requirePortalSession(revokedReq)).rejects.toThrow(/tạm khóa/);
  });
});
