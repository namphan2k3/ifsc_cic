import "server-only";
import { loadServerEnv } from "@/lib/env";
import {
  getCustomerContactRepository,
  getCustomerRepository,
} from "@/lib/repo-factory";
import { parseCookieValue, signHmacToken, verifyHmacToken } from "./crypto-session";

export const PORTAL_SESSION_COOKIE = "cic_lms_portal_session";
export const PORTAL_TENANT_HEADER = "x-portal-customer-id";

export interface PortalSessionPayload {
  sub: string;
  customerId: string;
  email?: string;
  username: string;
  fullName: string;
  companyName: string;
  taxCode?: string;
  exp: number;
}

export class UnauthorizedPortalError extends Error {
  public readonly statusCode: number;

  constructor(
    message = "Vui lòng đăng nhập để truy cập cổng quản lý bản quyền.",
    statusCode = 401,
  ) {
    super(message);
    this.name = "UnauthorizedPortalError";
    this.statusCode = statusCode;
  }
}

export class PortalTenantConflictError extends Error {
  public readonly statusCode = 409;

  constructor(
    message = "Đơn vị làm việc vừa được chuyển đổi ở tab khác. Trang sẽ tự tải lại để tránh ghi nhầm dữ liệu.",
  ) {
    super(message);
    this.name = "PortalTenantConflictError";
  }
}

export function createPortalSessionToken(
  contact: Omit<PortalSessionPayload, "exp">,
  ttlSeconds = 60 * 60 * 24 * 7,
): string {
  const env = loadServerEnv();
  const payload: PortalSessionPayload = {
    ...contact,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  return signHmacToken(payload, env.PORTAL_SESSION_SECRET);
}

const WRITE_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

export async function requirePortalSession(
  request: Request,
): Promise<PortalSessionPayload> {
  const env = loadServerEnv();
  const rawToken = parseCookieValue(
    request.headers.get("cookie"),
    PORTAL_SESSION_COOKIE,
  );
  const session = verifyHmacToken<PortalSessionPayload>(
    rawToken,
    env.PORTAL_SESSION_SECRET,
  );

  if (!session || !session.customerId || !session.sub) {
    throw new UnauthorizedPortalError();
  }

  // `BR-4.1.1` Live Revocation Check against BOTH `customer_contacts` and `customers`
  const [contact, customer] = await Promise.all([
    getCustomerContactRepository().findById(session.sub),
    getCustomerRepository().findById(session.customerId),
  ]);

  if (
    !contact ||
    !customer ||
    !contact.isActive ||
    !contact.canLogin ||
    contact.customerId !== session.customerId
  ) {
    throw new UnauthorizedPortalError(
      "Tài khoản hoặc đơn vị của bạn đã tạm khóa quyền truy cập Cổng Khách hàng.",
      401,
    );
  }

  // `BR-4.1.2` Multi-Tab Tenant Guard on state-mutating requests
  if (WRITE_METHODS.has(request.method.toUpperCase())) {
    const headerCustomerId = request.headers.get(PORTAL_TENANT_HEADER)?.trim();
    if (headerCustomerId && headerCustomerId !== session.customerId) {
      throw new PortalTenantConflictError();
    }
  }

  return {
    ...session,
    email: session.email ?? contact.email,
    fullName: contact.fullName,
    companyName: customer.companyName,
    taxCode: customer.taxCode,
  };
}
