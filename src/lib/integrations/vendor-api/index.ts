import "server-only";
import { VendorOpenApiHttpAdapter } from "./vendor-openapi-http.adapter";
import { VendorOpenApiMockAdapter } from "./vendor-openapi-mock.adapter";
import type { VendorKeyCheckAdapter, VendorOpenApiConfig } from "./types";

export function createVendorOpenApiAdapter(
  config: VendorOpenApiConfig,
): VendorKeyCheckAdapter {
  if (config.mode === "live") {
    return new VendorOpenApiHttpAdapter(config);
  }
  return new VendorOpenApiMockAdapter(config);
}

export * from "./types";
export {
  VendorOpenApiHttpAdapter,
  clearVendorOpenApiRsaCacheForTest,
} from "./vendor-openapi-http.adapter";
export { VendorOpenApiMockAdapter } from "./vendor-openapi-mock.adapter";
