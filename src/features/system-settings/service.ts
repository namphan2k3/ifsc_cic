import "server-only";
import {
  decryptSecret,
  encryptSecret,
  isMaskedSecretPlaceholder,
  maskSecret,
} from "@/lib/crypto-settings";
import { getSystemSettingRepository } from "@/lib/repo-factory";
import type { GstarCadAdapterConfig } from "@/lib/integrations/vendor-api";
import {
  VendorGstarCadStoredConfigSchema,
  VendorGstarCadUpdateInputSchema,
  type VendorGstarCadPublicConfig,
  type VendorGstarCadStoredConfig,
} from "./schema";

async function loadStoredGstarCad(): Promise<{
  stored: VendorGstarCadStoredConfig;
  updatedBy: string | null;
  updatedAt: string | null;
}> {
  const row = await getSystemSettingRepository().findByKey("vendor_gstarcad_config");
  const parsed = VendorGstarCadStoredConfigSchema.safeParse(row?.valueJson ?? {});
  return {
    stored: parsed.success
      ? parsed.data
      : VendorGstarCadStoredConfigSchema.parse({}),
    updatedBy: row?.updatedBy ?? null,
    updatedAt: row?.updatedAt ?? null,
  };
}

export const systemSettingsService = {
  /**
   * Returns masked GstarCAD OpenAPI settings safe for Admin UI (`BR-5.2.3`).
   */
  async getPublicGstarCadConfig(): Promise<VendorGstarCadPublicConfig> {
    const { stored, updatedBy, updatedAt } = await loadStoredGstarCad();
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
   * Returns decrypted runtime config for server-side Vendor API adapter ONLY.
   */
  async getRuntimeGstarCadAdapterConfig(): Promise<{
    enabled: boolean;
    batchLimit: number;
    concurrency: number;
    adapterConfig: GstarCadAdapterConfig;
  }> {
    const { stored } = await loadStoredGstarCad();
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
   * Updates GstarCAD config with AES-256-GCM encryption and mask-overwrite guard (`BR-5.2.3`).
   */
  async updateGstarCadConfig(
    rawInput: unknown,
    actorName: string,
  ): Promise<VendorGstarCadPublicConfig> {
    const parsed = VendorGstarCadUpdateInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Cấu hình OpenAPI GstarCAD không hợp lệ.",
      );
    }
    const input = parsed.data;
    const { stored: existing } = await loadStoredGstarCad();

    const nextKeyIdEncrypted = isMaskedSecretPlaceholder(input.accessKeyId)
      ? existing.accessKeyIdEncrypted
      : encryptSecret(input.accessKeyId ?? "");

    const nextKeySecretEncrypted = isMaskedSecretPlaceholder(input.accessKeySecret)
      ? existing.accessKeySecretEncrypted
      : encryptSecret(input.accessKeySecret ?? "");

    const nextStored: VendorGstarCadStoredConfig = {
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
      "vendor_gstarcad_config",
      nextStored,
      actorName,
    );

    return this.getPublicGstarCadConfig();
  },
};
