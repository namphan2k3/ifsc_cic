import "server-only";
import type { AdminRole } from "@/lib/auth/admin-session";
import type { SupportRequestType } from "@/features/support-requests/schema";

export type SupportCapability =
  | "support.view"
  | "support.handle_technical"
  | "support.handle_renewal";

export type DataScope = "all" | "unit" | "own";

export interface AdminPermissionProfile {
  capabilities: "*" | ReadonlySet<SupportCapability>;
  dataScope: DataScope;
}

/**
 * Default Capability + Data Scope matrix (`BD-04`, `BR-4.4.4`).
 * Services & API routes MUST check capabilities (`hasCapability`, `canHandleSupportType`,
 * `isCustomerVisibleInScope`) instead of hardcoding role names.
 */
const DEFAULT_ROLE_PROFILES: Record<AdminRole, AdminPermissionProfile> = {
  super_admin: {
    capabilities: "*",
    dataScope: "all",
  },
  license_operator: {
    capabilities: new Set<SupportCapability>([
      "support.view",
      "support.handle_technical",
      "support.handle_renewal",
    ]),
    dataScope: "all",
  },
  sales_viewer: {
    capabilities: new Set<SupportCapability>([
      "support.view",
      "support.handle_renewal",
    ]),
    dataScope: "own",
  },
};

export function resolveAdminPermissionProfile(
  role: AdminRole,
  override?: AdminPermissionProfile,
): AdminPermissionProfile {
  if (override) return override;
  return DEFAULT_ROLE_PROFILES[role];
}

export function hasCapability(
  profile: AdminPermissionProfile,
  capability: SupportCapability,
): boolean {
  if (profile.capabilities === "*") return true;
  return profile.capabilities.has(capability);
}

export function requiredCapabilityForSupportType(
  requestType: SupportRequestType,
): SupportCapability {
  return requestType === "renewal_quote"
    ? "support.handle_renewal"
    : "support.handle_technical";
}

export function canHandleSupportType(
  profile: AdminPermissionProfile,
  requestType: SupportRequestType,
): boolean {
  return hasCapability(profile, requiredCapabilityForSupportType(requestType));
}

export function isCustomerVisibleInScope(
  profile: AdminPermissionProfile,
  actor: { email?: string | null; unitCode?: string | null },
  customer: { saleOwnerEmail?: string | null; leadUnit?: string | null },
): boolean {
  if (profile.dataScope === "all") return true;

  const actorUnit = actor.unitCode?.trim().toLowerCase() ?? "";
  const custUnit = customer.leadUnit?.trim().toLowerCase() ?? "";
  if (profile.dataScope === "unit") {
    return Boolean(actorUnit && custUnit && actorUnit === custUnit);
  }

  // `own`: matches assigned sale email (primary) or same CIC lead unit (secondary fallback)
  const actorEmail = actor.email?.trim().toLowerCase() ?? "";
  const ownerEmail = customer.saleOwnerEmail?.trim().toLowerCase() ?? "";
  if (actorEmail && ownerEmail && actorEmail === ownerEmail) return true;
  if (actorUnit && custUnit && actorUnit === custUnit) return true;
  return false;
}
