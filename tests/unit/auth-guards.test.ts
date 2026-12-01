import { describe, it, expect } from "vitest";
import { loadServerEnv } from "@/lib/env";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  requireAdminSession,
} from "@/lib/auth/admin-session";
import {
  PORTAL_SESSION_COOKIE,
  createPortalSessionToken,
  requirePortalSession,
} from "@/lib/auth/portal-session";

describe("Security Guards: Fail-Fast Env & Dual Session Isolation", () => {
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
      sub: "contact-1",
      customerId: "cust-evn-tg",
      username: "it_evntg",
      fullName: "Phòng CNTT",
      companyName: "Điện lực Tiền Giang",
    });

    const forgedAdminReq = new Request("http://localhost:3000/api/admin/products", {
      headers: { cookie: `${ADMIN_SESSION_COOKIE}=${portalToken}` },
    });
    await expect(requireAdminSession(forgedAdminReq)).rejects.toThrow();

    const validPortalReq = new Request("http://localhost:3000/api/portal/keys", {
      headers: { cookie: `${PORTAL_SESSION_COOKIE}=${portalToken}` },
    });
    const portalSession = await requirePortalSession(validPortalReq);
    expect(portalSession.customerId).toBe("cust-evn-tg");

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
});
