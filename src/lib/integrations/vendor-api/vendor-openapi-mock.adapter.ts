import "server-only";
import type {
  VendorConnectionTestResult,
  VendorKeyCheckAdapter,
  VendorKeyCheckResult,
  VendorOpenApiConfig,
} from "./types";

function buildRichVendorPayload(params: {
  keyCode: string;
  status: "Initialized" | "Activated" | "Expired";
  firstActiveTime: string | null;
  invalidTime: string | null;
  licenseType: string;
  servicePeriod: string;
  remainderYears: number | null;
  nodeCount: number;
  activationCount: number;
}): Record<string, unknown> {
  const versionMatch = params.keyCode.match(/20\d{2}/);
  const versionCode = versionMatch ? versionMatch[0] : "2025";

  return {
    serialNumber: params.keyCode,
    status: params.status,
    productCode: "CAD_PRO_LICENSE",
    productName: `Phần mềm bản quyền kỹ thuật v${versionCode}`,
    versionCode,
    licenseType: params.licenseType,
    encryptionType: "SoftLock (Online Cloud Activation)",
    nodeCount: params.nodeCount,
    maxActivationCount: 2,
    activationCount: params.activationCount,
    servicePeriod: params.servicePeriod,
    inventoryArchiveCode: `CIC-VN-${versionCode}`,
    languageCodes: "vi-VN, en-US",
    freeUpgrade: params.servicePeriod === "Perpetual" ? "Yes (12 months)" : "Included",
    downwardToVersion: `${Number(versionCode) - 2}`,
    remainderYears: params.remainderYears,
    distributorName: "CIC Technology and Consultancy JSC",
    regionCode: "VN",
    createTime: "2025-11-01T02:00:00.000Z",
    firstActiveTime: params.firstActiveTime,
    invalidTime: params.invalidTime,
    lastOnlineTime: params.firstActiveTime ? new Date().toISOString() : null,
    _meta: {
      provider: "vendor_openapi",
      mode: "sandbox",
      simulated: true,
    },
  };
}

/**
 * Deterministic Sandbox adapter covering 4 standard vendor API scenarios when optional
 * third-party OpenAPI integration is enabled (`BR-5.2.*`).
 */
export class VendorOpenApiMockAdapter implements VendorKeyCheckAdapter {
  private readonly baseUrl: string;

  constructor(config?: Partial<VendorOpenApiConfig>) {
    this.baseUrl = (config?.baseUrl ?? "").replace(/\/+$/, "");
  }

  async testConnection(): Promise<VendorConnectionTestResult> {
    return {
      ok: true,
      provider: "vendor_openapi",
      mode: "sandbox",
      endpoint: this.baseUrl
        ? `${this.baseUrl}/openapi/v1/sn/clientrsa`
        : "sandbox://vendor-openapi",
      latencyMs: 42,
      message:
        "Sandbox OpenAPI hãng hoạt động ổn định (mô phỏng đầy đủ 20 trường thông số kỹ thuật).",
      rsaKeyCached: true,
    };
  }

  async querySerialKey(keyCode: string): Promise<VendorKeyCheckResult> {
    const upper = keyCode.trim().toUpperCase();

    if (upper.includes("ERR") || upper.includes("TIMEOUT")) {
      return {
        ok: false,
        provider: "vendor_openapi",
        mode: "sandbox",
        vendorStatus: null,
        activatedAt: null,
        expiredAt: null,
        rawPayload: {
          serialNumber: upper,
          httpStatus: 503,
          rescode: 50301,
          resmsg: "Vendor upstream service temporarily unavailable (Sandbox simulation)",
          _meta: { provider: "vendor_openapi", mode: "sandbox", simulated: true },
        },
        errorMessage:
          "Lỗi kết nối tạm thời tới cổng OpenAPI hãng (HTTP 503 - Sandbox simulation).",
        latencyMs: 120,
      };
    }

    if (upper.includes("DEMO") || upper.includes("EXPIRED")) {
      const firstActive = "2026-09-02T08:00:00.000Z";
      const invalidTime = "2026-10-01T00:00:00.000Z";
      return {
        ok: true,
        provider: "vendor_openapi",
        mode: "sandbox",
        vendorStatus: "expired",
        activatedAt: firstActive,
        expiredAt: invalidTime,
        rawPayload: buildRichVendorPayload({
          keyCode: upper,
          status: "Expired",
          firstActiveTime: firstActive,
          invalidTime,
          licenseType: "Standalone Trial 30 Days",
          servicePeriod: "30 Days",
          remainderYears: 0,
          nodeCount: 1,
          activationCount: 1,
        }),
        errorMessage: null,
        latencyMs: 58,
      };
    }

    if (upper.includes("SOON") || upper.includes("SUB")) {
      const now = new Date();
      const firstActive = new Date(now.getTime() - 350 * 86_400_000).toISOString();
      const invalidTime = new Date(now.getTime() + 15 * 86_400_000).toISOString();
      return {
        ok: true,
        provider: "vendor_openapi",
        mode: "sandbox",
        vendorStatus: "activated",
        activatedAt: firstActive,
        expiredAt: invalidTime,
        rawPayload: buildRichVendorPayload({
          keyCode: upper,
          status: "Activated",
          firstActiveTime: firstActive,
          invalidTime,
          licenseType: "Standalone Annual Subscription",
          servicePeriod: "12 Months",
          remainderYears: 0.04,
          nodeCount: 1,
          activationCount: 1,
        }),
        errorMessage: null,
        latencyMs: 54,
      };
    }

    if (
      upper.includes("91A4") ||
      upper.includes("77C2") ||
      upper.includes("INIT") ||
      upper.includes("STOCK")
    ) {
      return {
        ok: true,
        provider: "vendor_openapi",
        mode: "sandbox",
        vendorStatus: "initialized",
        activatedAt: null,
        expiredAt: null,
        rawPayload: buildRichVendorPayload({
          keyCode: upper,
          status: "Initialized",
          firstActiveTime: null,
          invalidTime: null,
          licenseType: "Standalone Perpetual",
          servicePeriod: "Perpetual",
          remainderYears: null,
          nodeCount: 1,
          activationCount: 0,
        }),
        errorMessage: null,
        latencyMs: 49,
      };
    }

    const firstActive = "2026-11-17T08:45:00.000Z";
    return {
      ok: true,
      provider: "vendor_openapi",
      mode: "sandbox",
      vendorStatus: "activated",
      activatedAt: firstActive,
      expiredAt: null,
      rawPayload: buildRichVendorPayload({
        keyCode: upper,
        status: "Activated",
        firstActiveTime: firstActive,
        invalidTime: null,
        licenseType: "Standalone Perpetual",
        servicePeriod: "Perpetual",
        remainderYears: null,
        nodeCount: 1,
        activationCount: 1,
      }),
      errorMessage: null,
      latencyMs: 63,
    };
  }
}
