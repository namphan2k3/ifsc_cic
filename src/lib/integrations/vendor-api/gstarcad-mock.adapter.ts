import "server-only";
import type {
  GstarCadAdapterConfig,
  VendorConnectionTestResult,
  VendorKeyCheckAdapter,
  VendorKeyCheckResult,
} from "./types";

function buildRichGstarPayload(params: {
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
    productCode: "ENJICAD_PRO",
    productName: `enjiCAD ${versionCode} Professional`,
    versionCode,
    licenseType: params.licenseType,
    encryptionType: "SoftLock (Online Cloud Activation)",
    nodeCount: params.nodeCount,
    maxActivationCount: 2,
    activationCount: params.activationCount,
    servicePeriod: params.servicePeriod,
    inventoryArchiveCode: `CIC-GSTAR-${versionCode}-VN`,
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
      provider: "gstarcad",
      mode: "sandbox",
      simulated: true,
    },
  };
}

/**
 * Deterministic Sandbox adapter covering all 4 real-world vendor scenarios (`Mốc 5.2`):
 * 1. Network / API Error (`ERR` or `TIMEOUT` in keyCode)
 * 2. Expired key (`DEMO` or `EXPIRED` in keyCode)
 * 3. Expiring soon / active subscription (`SOON` or `SUB` in keyCode)
 * 4. Initialized unactivated pool key (`91A4`, `77C2`, `INIT`, `NEW`) vs Activated perpetual key
 */
export class GstarCadMockAdapter implements VendorKeyCheckAdapter {
  private readonly baseUrl: string;

  constructor(config?: Partial<GstarCadAdapterConfig>) {
    this.baseUrl = (config?.baseUrl ?? "https://openapi.gstarcad.net").replace(/\/+$/, "");
  }

  async testConnection(): Promise<VendorConnectionTestResult> {
    return {
      ok: true,
      provider: "gstarcad",
      mode: "sandbox",
      endpoint: `${this.baseUrl}/openapi/v1/sn/clientrsa`,
      latencyMs: 42,
      message:
        "Sandbox OpenAPI GstarCAD / enjiCAD hoạt động ổn định (mô phỏng đầy đủ 22 trường kỹ thuật).",
      rsaKeyCached: true,
    };
  }

  async querySerialKey(keyCode: string): Promise<VendorKeyCheckResult> {
    const upper = keyCode.trim().toUpperCase();

    // Scenario 4: Simulated Vendor API connection / timeout error
    if (upper.includes("ERR") || upper.includes("TIMEOUT")) {
      return {
        ok: false,
        provider: "gstarcad",
        mode: "sandbox",
        vendorStatus: null,
        activatedAt: null,
        expiredAt: null,
        rawPayload: {
          serialNumber: upper,
          httpStatus: 503,
          rescode: 50301,
          resmsg: "Vendor upstream service temporarily unavailable (Sandbox simulation)",
          _meta: { provider: "gstarcad", mode: "sandbox", simulated: true },
        },
        errorMessage:
          "Lỗi kết nối tạm thời tới OpenAPI GstarCAD (HTTP 503 - Sandbox simulation).",
        latencyMs: 120,
      };
    }

    // Scenario 3: Expired trial / demo key
    if (upper.includes("DEMO") || upper.includes("EXPIRED")) {
      const firstActive = "2026-09-02T08:00:00.000Z";
      const invalidTime = "2026-10-01T00:00:00.000Z";
      return {
        ok: true,
        provider: "gstarcad",
        mode: "sandbox",
        vendorStatus: "expired",
        activatedAt: firstActive,
        expiredAt: invalidTime,
        rawPayload: buildRichGstarPayload({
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

    // Scenario 3b: Expiring soon subscription key (+15 days from now)
    if (upper.includes("SOON") || upper.includes("SUB")) {
      const now = new Date();
      const firstActive = new Date(now.getTime() - 350 * 86_400_000).toISOString();
      const invalidTime = new Date(now.getTime() + 15 * 86_400_000).toISOString();
      return {
        ok: true,
        provider: "gstarcad",
        mode: "sandbox",
        vendorStatus: "activated",
        activatedAt: firstActive,
        expiredAt: invalidTime,
        rawPayload: buildRichGstarPayload({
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

    // Scenario 1: Unactivated / Initialized stock key (e.g. pool stock keys)
    if (
      upper.includes("91A4") ||
      upper.includes("77C2") ||
      upper.includes("INIT") ||
      upper.includes("STOCK")
    ) {
      return {
        ok: true,
        provider: "gstarcad",
        mode: "sandbox",
        vendorStatus: "initialized",
        activatedAt: null,
        expiredAt: null,
        rawPayload: buildRichGstarPayload({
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

    // Scenario 2: Activated Perpetual key (`invalidTime = null` -> verifies BR-5.2.1 No-Null-Overwrite)
    const firstActive = "2026-11-17T08:45:00.000Z";
    return {
      ok: true,
      provider: "gstarcad",
      mode: "sandbox",
      vendorStatus: "activated",
      activatedAt: firstActive,
      expiredAt: null,
      rawPayload: buildRichGstarPayload({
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
