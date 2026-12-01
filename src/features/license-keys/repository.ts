import type {
  CreateLicenseKeyEntry,
  LicenseKey,
  LicenseVendorStatus,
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
}
