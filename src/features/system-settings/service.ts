import "server-only";
import {
  decryptSecret,
  encryptSecret,
  isMaskedSecretPlaceholder,
  maskSecret,
} from "@/lib/crypto-settings";
import { getSystemSettingRepository } from "@/lib/repo-factory";
import type { VendorOpenApiConfig } from "@/lib/integrations/vendor-api";
import {
  VendorApiStoredConfigSchema,
  VendorApiUpdateInputSchema,
  type VendorApiPublicConfig,
  type VendorApiStoredConfig,
} from "./schema";

async function loadStoredVendorApi(): Promise<{
  stored: VendorApiStoredConfig;
  updatedBy: string | null;
  updatedAt: string | null;
}> {
  const row = await getSystemSettingRepository().findByKey("vendor_api_config");
  const parsed = VendorApiStoredConfigSchema.safeParse(row?.valueJson ?? {});
  return {
    stored: parsed.success
      ? parsed.data
      : VendorApiStoredConfigSchema.parse({}),
    updatedBy: row?.updatedBy ?? null,
    updatedAt: row?.updatedAt ?? null,
  };
}

export const systemSettingsService = {
  /**
   * Returns masked optional Vendor OpenAPI settings safe for Admin UI (`BR-5.2.3`, `BD-18`).
   */
  async getPublicVendorApiConfig(): Promise<VendorApiPublicConfig> {
    const { stored, updatedBy, updatedAt } = await loadStoredVendorApi();
    return {
      enabled: stored.enabled,
      mode: stored.mode,
      baseUrl: stored.baseUrl,
      accessKeyIdMasked: maskSecret(stored.accessKeyIdEncrypted),
      accessKeySecretMasked: maskSecret(stored.accessKeySecretEncrypted),
      hasAccessKeyIdConfigured: Boolean(stored.accessKeyIdEncrypted),
      hasAccessKeySecretConfigured: Boolean(stored.accessKeySecretEncrypted),
      timeoutMs: stored.timeoutMs,
      batchLimit: stored.batchLimit,
      concurrency: stored.concurrency,
      updatedBy,
      updatedAt,
    };
  },

  /**
   * Returns decrypted runtime config for server-side Vendor OpenAPI adapter ONLY.
   */
  async getRuntimeVendorApiAdapterConfig(): Promise<{
    enabled: boolean;
    batchLimit: number;
    concurrency: number;
    adapterConfig: VendorOpenApiConfig;
  }> {
    const { stored } = await loadStoredVendorApi();
    return {
      enabled: stored.enabled,
      batchLimit: stored.batchLimit,
      concurrency: stored.concurrency,
      adapterConfig: {
        mode: stored.mode,
        baseUrl: stored.baseUrl,
        accessKeyId: decryptSecret(stored.accessKeyIdEncrypted),
        accessKeySecret: decryptSecret(stored.accessKeySecretEncrypted),
        timeoutMs: stored.timeoutMs,
      },
    };
  },

  /**
   * Updates optional Vendor OpenAPI config with AES-256-GCM encryption and mask-overwrite guard (`BR-5.2.3`).
   */
  async updateVendorApiConfig(
    rawInput: unknown,
    actorName: string,
  ): Promise<VendorApiPublicConfig> {
    const parsed = VendorApiUpdateInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Cấu hình OpenAPI hãng không hợp lệ.",
      );
    }
    const input = parsed.data;
    const { stored: existing } = await loadStoredVendorApi();

    const nextKeyIdEncrypted = isMaskedSecretPlaceholder(input.accessKeyId)
      ? existing.accessKeyIdEncrypted
      : encryptSecret(input.accessKeyId ?? "");

    const nextKeySecretEncrypted = isMaskedSecretPlaceholder(input.accessKeySecret)
      ? existing.accessKeySecretEncrypted
      : encryptSecret(input.accessKeySecret ?? "");

    const nextStored: VendorApiStoredConfig = {
      enabled: input.enabled,
      mode: input.mode,
      baseUrl: input.baseUrl.replace(/\/+$/, ""),
      accessKeyIdEncrypted: nextKeyIdEncrypted,
      accessKeySecretEncrypted: nextKeySecretEncrypted,
      timeoutMs: input.timeoutMs ?? existing.timeoutMs,
      batchLimit: input.batchLimit ?? existing.batchLimit,
      concurrency: input.concurrency ?? existing.concurrency,
    };

    await getSystemSettingRepository().upsert(
      "vendor_api_config",
      nextStored,
      actorName,
    );

    return this.getPublicVendorApiConfig();
  },
};
