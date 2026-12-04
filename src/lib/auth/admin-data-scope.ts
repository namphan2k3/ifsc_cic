import "server-only";
import type { AdminSessionPayload } from "@/lib/auth/admin-session";
import {
  isCustomerVisibleInScope,
  resolveAdminPermissionProfile,
} from "@/lib/auth/rbac-capabilities";
import {
  getAdminUserRepository,
  getCustomerRepository,
} from "@/lib/repo-factory";

/**
 * Resolves the set of `customerId` values visible to the authenticated Admin session (`BD-04`).
 * - Returns `null` when `dataScope === "all"` (unrestricted; skips extra lookup).
 * - Returns a strict `Set<string>` when scoped to `"unit"` or `"own"` (e.g. `sales_viewer`).
 */
export async function resolveAdminVisibleCustomerIds(
  session: AdminSessionPayload,
): Promise<Set<string> | null> {
  const profile = resolveAdminPermissionProfile(session.role);
  if (profile.dataScope === "all") {
    return null;
  }

  const [staff, customers] = await Promise.all([
    getAdminUserRepository().findById(session.sub),
    getCustomerRepository().findAll(),
  ]);

  const actor = {
    email: staff?.email ?? null,
    unitCode: staff?.unitCode ?? null,
  };

  const visible = new Set<string>();
  for (const customer of customers) {
    if (isCustomerVisibleInScope(profile, actor, customer)) {
      visible.add(customer.id);
    }
  }
  return visible;
}

export async function isCustomerIdVisibleForAdmin(
  session: AdminSessionPayload,
  customerId: string,
): Promise<boolean> {
  const visible = await resolveAdminVisibleCustomerIds(session);
  if (visible === null) return true;
  return visible.has(customerId);
}

export function filterByCustomerScope<T>(
  items: T[],
  visibleCustomerIds: Set<string> | null,
  getCustomerId: (item: T) => string | null | undefined,
): T[] {
  if (visibleCustomerIds === null) return items;
  return items.filter((item) => {
    const cid = getCustomerId(item);
    return typeof cid === "string" && visibleCustomerIds.has(cid);
  });
}
