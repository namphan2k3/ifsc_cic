import "server-only";
import { GstarCadHttpAdapter } from "./gstarcad-http.adapter";
import { GstarCadMockAdapter } from "./gstarcad-mock.adapter";
import type { GstarCadAdapterConfig, VendorKeyCheckAdapter } from "./types";

export function createGstarCadAdapter(
  config: GstarCadAdapterConfig,
): VendorKeyCheckAdapter {
  if (config.mode === "live") {
    return new GstarCadHttpAdapter(config);
  }
  return new GstarCadMockAdapter(config);
}

export * from "./types";
export { GstarCadHttpAdapter, clearGstarCadRsaCacheForTest } from "./gstarcad-http.adapter";
export { GstarCadMockAdapter } from "./gstarcad-mock.adapter";
