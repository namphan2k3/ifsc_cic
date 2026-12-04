import "server-only";
import { cookies, headers } from "next/headers";
import { loadServerEnv } from "@/lib/env";
import {
  getAdminUserRepository,
  getCustomerContactRepository,
  getCustomerRepository,
} from "@/lib/repo-factory";
import { isCustomPortalHostname } from "@/lib/portal-href";
import { verifyHmacToken } from "./crypto-session";
import {
  ADMIN_SESSION_COOKIE,
  type AdminSessionPayload,
} from "./admin-session";
import {
  PORTAL_SESSION_COOKIE,
  type PortalSessionPayload,
} from "./portal-session";
import type { CustomerContact } from "@/features/customer-contacts/schema";
import type { Customer } from "@/features/customers/schema";
import type { PortalCompanyOption } from "@/features/customer-contacts/service";

export function getServerAdminSession(): AdminSessionPayload | null {
  const env = loadServerEnv();
  const rawToken = cookies().get(ADMIN_SESSION_COOKIE)?.value;
  return verifyHmacToken<AdminSessionPayload>(rawToken, env.ADMIN_SESSION_SECRET);
}

export type VerifiedAdminServerState =
  | { status: "unauthenticated" }
  | { status: "revoked" }
  | { status: "active"; session: AdminSessionPayload };

/**
 * Live server-side Admin session verifier matching Portal `BR-4.1.1`:
 * checks live `cic_license.admin_users` active status & role on every protected layout load.
 */
export async function verifyActiveServerAdminSession(): Promise<VerifiedAdminServerState> {
  const session = getServerAdminSession();
  if (!session || !session.sub) {
    return { status: "unauthenticated" };
  }

  const liveUser = await getAdminUserRepository().findById(session.sub);
  if (!liveUser || !liveUser.isActive) {
    return { status: "revoked" };
  }

  return {
    status: "active",
    session: {
      ...session,
      username: liveUser.username,
      fullName: liveUser.fullName,
      role: liveUser.role,
    },
  };
}

export function getServerPortalSession(): PortalSessionPayload | null {
  const env = loadServerEnv();
  const rawToken = cookies().get(PORTAL_SESSION_COOKIE)?.value;
  const session = verifyHmacToken<PortalSessionPayload>(
    rawToken,
    env.PORTAL_SESSION_SECRET,
  );
  if (!session || !session.customerId || !session.sub) return null;
  return session;
}

export function isServerOnCustomPortalHost(): boolean {
  const hdrs = headers();
  if (hdrs.get("x-cic-portal-host") === "1") return true;
  const rawHost = hdrs.get("x-forwarded-host") ?? hdrs.get("host");
  return isCustomPortalHostname(rawHost, loadServerEnv().PORTAL_HOSTNAME);
}

export type VerifiedPortalServerState =
  | { status: "unauthenticated" }
  | { status: "revoked" }
  | {
      status: "active";
      session: PortalSessionPayload;
      contact: CustomerContact;
      customer: Customer;
      availableCompanies: PortalCompanyOption[];
      useShortPortalPaths: boolean;
    };

/**
 * Live server-side Portal session verifier (`BR-4.1.1` & `Phase 4 Section 7 #2`):
 * Checks live `customer_contacts` & `customers` state. Never modifies cookies directly
 * inside Server Components — callers redirect revoked sessions to `/api/portal/auth/logout?reason=locked`.
 */
export async function verifyActiveServerPortalSession(): Promise<VerifiedPortalServerState> {
  const session = getServerPortalSession();
  if (!session) return { status: "unauthenticated" };

  const contactRepo = getCustomerContactRepository();
  const customerRepo = getCustomerRepository();

  const [contact, customer] = await Promise.all([
    contactRepo.findById(session.sub),
    customerRepo.findById(session.customerId),
  ]);

  if (
    !contact ||
    !customer ||
    !contact.isActive ||
    !contact.canLogin ||
    contact.customerId !== session.customerId
  ) {
    return { status: "revoked" };
  }

  // Load all active companies linked to this email for the Tenant Switcher (`BD-07`)
  const loginCandidates = await contactRepo.findLoginCandidatesByEmail(contact.email);
  const allCustomers = await customerRepo.findAll();
  const customerMap = new Map(allCustomers.map((c) => [c.id, c]));

  const seenCustomerIds = new Set<string>();
  const availableCompanies: PortalCompanyOption[] = [];
  for (const candidate of loginCandidates) {
    const cust = customerMap.get(candidate.contact.customerId);
    if (cust && !seenCustomerIds.has(cust.id)) {
      seenCustomerIds.add(cust.id);
      availableCompanies.push({
        customerId: cust.id,
        companyName: cust.companyName,
        taxCode: cust.taxCode,
      });
    }
  }

  return {
    status: "active",
    session: {
      ...session,
      email: contact.email,
      fullName: contact.fullName,
      companyName: customer.companyName,
      taxCode: customer.taxCode,
    },
    contact,
    customer,
    availableCompanies,
    useShortPortalPaths: isServerOnCustomPortalHost(),
  };
}

export function buildCookieOptions(maxAgeSeconds: number) {
  const env = loadServerEnv();
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: env.NODE_ENV === "production",
    maxAge: maxAgeSeconds,
  };
}
