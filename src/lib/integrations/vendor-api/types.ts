export type VendorAdapterMode = "sandbox" | "live";

export type VendorNormalizedStatus = "initialized" | "activated" | "expired";

export interface VendorOpenApiConfig {
  mode: VendorAdapterMode;
  baseUrl: string;
  accessKeyId: string;
  accessKeySecret: string;
  timeoutMs?: number;
}

export interface VendorKeyCheckResult {
  ok: boolean;
  provider: "vendor_openapi";
  mode: VendorAdapterMode;
  vendorStatus: VendorNormalizedStatus | null;
  activatedAt: string | null;
  expiredAt: string | null;
  rawPayload: Record<string, unknown>;
  errorMessage: string | null;
  latencyMs: number;
}

export interface VendorConnectionTestResult {
  ok: boolean;
  provider: "vendor_openapi";
  mode: VendorAdapterMode;
  endpoint: string;
  latencyMs: number;
  message: string;
  rsaKeyCached: boolean;
}

export interface VendorKeyCheckAdapter {
  testConnection(): Promise<VendorConnectionTestResult>;
  querySerialKey(keyCode: string): Promise<VendorKeyCheckResult>;
}
