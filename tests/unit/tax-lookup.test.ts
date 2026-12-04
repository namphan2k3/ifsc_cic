import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CassoIdkitTaxLookupAdapter,
  VietQrLegacyTaxLookupAdapter,
  extractProvinceFromAddress,
  inferTaxStatusActive,
  lookupTaxCodeExternal,
  resetCassoJwtCacheForTest,
} from "@/lib/integrations/tax-lookup";
import { customersService } from "@/features/customers/service";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { resetMockCustomersStoreForTest } from "@/features/customers/mock.repo";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Pluggable Tax Code Lookup Adapters (Casso IDKit + VietQR Fallback)", () => {
  const originalFetch = globalThis.fetch;
  const savedEnv: Record<string, string | undefined> = {};
  const envKeys = [
    "DATA_SOURCE",
    "TAX_LOOKUP_PROVIDER",
    "CASSO_IDKIT_BASE_URL",
    "CASSO_IDKIT_APP_ID",
    "CASSO_IDKIT_APP_SECRET",
  ];

  beforeEach(() => {
    for (const k of envKeys) {
      savedEnv[k] = process.env[k];
    }
    process.env.DATA_SOURCE = "mock";
    process.env.TAX_LOOKUP_PROVIDER = "auto";
    process.env.CASSO_IDKIT_BASE_URL = "https://openapi.casso.vn";
    process.env.CASSO_IDKIT_APP_ID = "test-casso-app";
    process.env.CASSO_IDKIT_APP_SECRET = "test-casso-secret";
    resetCassoJwtCacheForTest();
    resetMockCustomersStoreForTest();
    resetRepositoriesForTest();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    resetCassoJwtCacheForTest();
    for (const k of envKeys) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
  });

  it("extracts province cleanly (stripping Việt Nam/TP./Tỉnh) and infers tax status", () => {
    expect(
      extractProvinceFromAddress("Số 4 Tôn Thất Tùng, Phường Kim Liên, TP Hà Nội"),
    ).toBe("Hà Nội");
    expect(
      extractProvinceFromAddress("Phường Linh Trung, TP. Thủ Đức, Thành phố Hồ Chí Minh, Việt Nam"),
    ).toBe("Hồ Chí Minh");
    expect(inferTaxStatusActive("NNT đang hoạt động")).toBe(true);
    expect(
      inferTaxStatusActive("NNT ngừng hoạt động và đã hoàn thành thủ tục chấm dứt hiệu lực MST"),
    ).toBe(false);
  });

  it("caches OAuth2 JWT across consecutive lookups and refreshes once on 401", async () => {
    let tokenCalls = 0;
    let businessCalls = 0;

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/oauth/token")) {
        tokenCalls += 1;
        return jsonResponse({
          access_token: `jwt-token-${tokenCalls}`,
          expires_in: 900,
        });
      }
      if (url.includes("/idkit/v1/business/0316794479")) {
        businessCalls += 1;
        // Simulate expired token on 3rd lookup to verify 1x 401 refresh
        if (businessCalls === 3) {
          return jsonResponse({ error: "unauthorized" }, 401);
        }
        return jsonResponse({
          business: {
            taxCode: "0316794479",
            name: "CÔNG TY TNHH CASSO",
            address: "Khu Công Nghệ Phần Mềm, Thành phố Hồ Chí Minh",
            taxDepartment: "Chi cục Thuế TP Thủ Đức",
            status: "NNT đang hoạt động",
            source: "https://www.gdt.gov.vn",
          },
        });
      }
      return jsonResponse({}, 404);
    }) as typeof fetch;

    const adapter = new CassoIdkitTaxLookupAdapter();
    const ac = new AbortController();

    const first = await adapter.lookup("0316794479", "business", ac.signal);
    const second = await adapter.lookup("0316794479", "business", ac.signal);
    expect(first.status).toBe("found");
    expect(second.status).toBe("found");
    expect(first.record?.companyName).toBe("CÔNG TY TNHH CASSO");
    expect(first.record?.province).toBe("Hồ Chí Minh");
    expect(first.record?.isTaxActive).toBe(true);
    expect(tokenCalls).toBe(1); // JWT was cached!

    // 3rd call hits 401 -> refreshes token once -> retries & succeeds
    const third = await adapter.lookup("0316794479", "business", ac.signal);
    expect(third.status).toBe("found");
    expect(tokenCalls).toBe(2);
    expect(businessCalls).toBe(4);
  });

  it("supports 12-digit household lookup and warns when tax code is inactive", async () => {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/oauth/token")) {
        return jsonResponse({ access_token: "jwt-hh", expires_in: 900 });
      }
      if (url.includes("/idkit/v1/household/001089012345")) {
        return jsonResponse({
          household: {
            taxCode: "001089012345",
            name: "HỘ KINH DOANH NGUYỄN VĂN A",
            address: "Số 12 Phố Huế, TP Hà Nội",
            taxDepartment: "Thuế Quận Hai Bà Trưng",
            status: "NNT ngừng hoạt động và đã đóng MST",
          },
        });
      }
      return jsonResponse({}, 404);
    }) as typeof fetch;

    const res = await customersService.lookupTaxCode("001089012345");
    expect(res.found).toBe(true);
    expect(res.provider).toBe("casso_idkit");
    expect(res.data?.companyName).toBe("HỘ KINH DOANH NGUYỄN VĂN A");
    expect(res.data?.isTaxActive).toBe(false);
    expect(res.message).toContain("ngừng hoạt động");
  });

  it("falls back automatically from Casso (429/502) to VietQR v2, and respects TAX_LOOKUP_PROVIDER=none", async () => {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("openapi.casso.vn")) {
        return jsonResponse({ error: "rate_limited" }, 429);
      }
      if (url.includes("api.vietqr.io/v2/business/0100106169")) {
        return jsonResponse({
          code: "00",
          data: {
            id: "0100106169",
            name: "CÔNG TY CỔ PHẦN CONINCO",
            shortName: "CONINCO",
            address: "Số 4 Tôn Thất Tùng, Thành phố Hà Nội",
          },
        });
      }
      return jsonResponse({}, 404);
    }) as typeof fetch;

    const res = await lookupTaxCodeExternal("0100106169", "business", {
      providers: [new CassoIdkitTaxLookupAdapter(), new VietQrLegacyTaxLookupAdapter()],
    });
    expect(res.status).toBe("found");
    expect(res.provider).toBe("vietqr_legacy");
    expect(res.record?.shortName).toBe("CONINCO");

    process.env.TAX_LOOKUP_PROVIDER = "none";
    const disabledRes = await lookupTaxCodeExternal("0100106169", "business");
    expect(disabledRes.status).toBe("unavailable");
    expect(disabledRes.provider).toBe("none");
  });
});
