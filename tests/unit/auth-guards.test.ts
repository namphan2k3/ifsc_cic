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

const SEED_CONTACT_TG = "44444444-4444-4444-8444-444444444401";
const SEED_CUST_TG = "33333333-3333-4333-8333-333333333301";
const SEED_CUST_BT = "33333333-3333-4333-8333-333333333303";

describe("Security Guards: Fail-Fast Env, Dual Session Isolation & Live Revocation", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetRepositoriesForTest();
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
      sub: "staff-1",
      username: "sale_dcs",
      fullName: "Sale DCS",
      role: "sales_viewer",
    });
    const viewerWriteReq = new Request("http://localhost:3000/api/admin/products", {
      headers: { cookie: `${ADMIN_SESSION_COOKIE}=${viewerToken}` },
    });
    await expect(
      requireAdminSession(viewerWriteReq, ["super_admin", "license_operator"]),
    ).rejects.toThrow(/không đủ quyền/);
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
