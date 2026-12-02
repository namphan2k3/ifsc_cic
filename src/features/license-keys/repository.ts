import type {
  CreateLicenseKeyEntry,
  LicenseKey,
  LicenseVendorStatus,
  PortalAllocationPatch,
  SelfCheckinOverwritePayload,
  UpdateCustomerKeyInput,
} from "./schema";

export interface LicenseKeyFilter {
  search?: string;
  customerId?: string;
  contractId?: string;
  productId?: string;
  vendorStatus?: LicenseVendorStatus | "all";
  isCicProvided?: boolean;
}

export interface LicenseKeyRepository {
  findAll(filter?: LicenseKeyFilter): Promise<LicenseKey[]>;
  findById(id: string): Promise<LicenseKey | null>;
  /**
   * Returns active canonical (`UPPER(key_code)`) keys among CIC-provided records
   * (`is_cic_provided = true AND vendor_status <> 'revoked'`), matching Partial Unique (`BR-3.2.4`).
   */
  findActiveCicCanonicalCodes(canonicalCodes: string[]): Promise<Set<string>>;
  createBatch(entries: CreateLicenseKeyEntry[]): Promise<LicenseKey[]>;
  updateAdminFields(
    id: string,
    input: UpdateCustomerKeyInput,
    actorName: string,
  ): Promise<LicenseKey>;
  /**
   * Marks key as `revoked`, appends reason into `adminNote`, and burns `checkinTokenHash = null` (`BR-3.2.5`).
   */
  revoke(id: string, reason: string, actorName: string): Promise<LicenseKey>;
  /**
   * Updates ONLY the 8 customer allocation fields on a CIC-provided active key belonging to `customerId` (`BD-06`).
   */
  updatePortalAllocation(
    id: string,
    customerId: string,
    patch: PortalAllocationPatch,
    actorName: string,
  ): Promise<LicenseKey>;
  /**
   * Atomic batch allocation update for Portal Excel/CSV Import (`BR-4.2.3`).
   */
  updatePortalAllocationBatch(
    customerId: string,
    updates: Array<{ id: string; patch: PortalAllocationPatch }>,
    actorName: string,
  ): Promise<LicenseKey[]>;
  /**
   * Stores SHA-256 hash of a 1-time Self-Checkin token (`BR-4.3.1`), overwriting any prior unused link.
   */
  setCheckinTokenHash(
    id: string,
    customerId: string,
    tokenHash: string,
    expiresAtIso: string,
    actorName: string,
  ): Promise<{ key: LicenseKey; replacedExisting: boolean }>;
  /**
   * Revokes any active Self-Checkin link on a key belonging to `customerId` (`BR-4.3.1`).
   */
  clearCheckinTokenHash(
    id: string,
    customerId: string,
    actorName: string,
  ): Promise<LicenseKey>;
  /**
   * Looks up a single active CIC key by SHA-256 token hash if unexpired and not revoked (`BR-4.3.2`).
   */
  findActiveByCheckinTokenHash(
    tokenHash: string,
    nowIso: string,
  ): Promise<LicenseKey | null>;
  /**
   * Atomic One-Time Burn (`BR-4.3.3` & `Section 7 #3`):
   * Overwrites all 8 allocation fields (`customerNote = null`, optional empties = `null`),
   * burns `checkinTokenHash = null`, and returns `null` if token is missing/expired/already burned.
   */
  consumeCheckinTokenAndUpdate(
    tokenHash: string,
    nowIso: string,
    payload: SelfCheckinOverwritePayload,
  ): Promise<LicenseKey | null>;
}
