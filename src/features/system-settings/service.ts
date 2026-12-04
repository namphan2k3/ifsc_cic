import "server-only";
import {
  decryptSecret,
  encryptSecret,
  isMaskedSecretPlaceholder,
  maskSecret,
} from "@/lib/crypto-settings";
import { loadServerEnv } from "@/lib/env";
import { getSystemSettingRepository } from "@/lib/repo-factory";
import type { VendorOpenApiConfig } from "@/lib/integrations/vendor-api";
import {
  CicErpStoredConfigSchema,
  CicErpUpdateInputSchema,
  SmtpStoredConfigSchema,
  SmtpUpdateInputSchema,
  VendorApiStoredConfigSchema,
  VendorApiUpdateInputSchema,
  type CicErpPublicConfig,
  type CicErpStoredConfig,
  type SmtpPublicConfig,
  type SmtpRuntimeConfig,
  type SmtpStoredConfig,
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

  async getPublicSmtpConfig(): Promise<SmtpPublicConfig> {
    const row = await getSystemSettingRepository().findByKey("smtp_config");
    const parsed = SmtpStoredConfigSchema.safeParse(row?.valueJson ?? {});
    const stored = parsed.success ? parsed.data : SmtpStoredConfigSchema.parse({});
    const env = loadServerEnv();

    const hasDbCredentials = Boolean(stored.user && stored.passEncrypted);
    const hasEnvCredentials =
      env.NODE_ENV !== "test" &&
      Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
    const useEnvDefaults = !hasDbCredentials && hasEnvCredentials;
    const envPort = env.SMTP_PORT ? Number(env.SMTP_PORT) : 587;
    const validEnvPort = Number.isNaN(envPort) ? 587 : envPort;
    const envSecure = env.SMTP_SECURE === "true" || validEnvPort === 465;

    const effectiveUser = useEnvDefaults
      ? env.SMTP_USER || ""
      : stored.user || (env.NODE_ENV !== "test" ? env.SMTP_USER || "" : "");
    const effectivePassSource = useEnvDefaults
      ? env.SMTP_PASS || ""
      : stored.passEncrypted || (env.NODE_ENV !== "test" ? env.SMTP_PASS || "" : "");

    return {
      mode: useEnvDefaults ? "smtp" : stored.mode,
      host: useEnvDefaults
        ? env.SMTP_HOST || "smtp.gmail.com"
        : stored.host || env.SMTP_HOST || "smtp.gmail.com",
      port: useEnvDefaults ? validEnvPort : stored.port || validEnvPort,
      secure: useEnvDefaults ? envSecure : stored.secure,
      user: effectiveUser,
      passMasked: maskSecret(effectivePassSource),
      hasPassConfigured: Boolean(effectivePassSource),
      fromName: useEnvDefaults
        ? env.MAIL_FROM_NAME || stored.fromName || "CIC Technology & Consultancy"
        : stored.fromName || env.MAIL_FROM_NAME || "CIC Technology & Consultancy",
      fromAddress: useEnvDefaults
        ? env.MAIL_FROM_ADDRESS || stored.fromAddress || "noreply@cic.com.vn"
        : stored.fromAddress || env.MAIL_FROM_ADDRESS || "noreply@cic.com.vn",
      adminNotificationEmail: useEnvDefaults
        ? env.ADMIN_NOTIFICATION_EMAIL || stored.adminNotificationEmail || ""
        : stored.adminNotificationEmail || env.ADMIN_NOTIFICATION_EMAIL || "",
      testRedirectEmail:
        stored.testRedirectEmail ||
        (env.NODE_ENV !== "test" ? env.EMAIL_TEST_REDIRECT || "" : ""),
      updatedBy: row?.updatedBy ?? null,
      updatedAt: row?.updatedAt ?? null,
    };
  },

  async getRuntimeSmtpConfig(): Promise<SmtpRuntimeConfig> {
    const row = await getSystemSettingRepository().findByKey("smtp_config");
    const parsed = SmtpStoredConfigSchema.safeParse(row?.valueJson ?? {});
    const stored = parsed.success ? parsed.data : SmtpStoredConfigSchema.parse({});
    const env = loadServerEnv();

    const hasDbCredentials = Boolean(stored.user && stored.passEncrypted);
    const hasEnvCredentials =
      env.NODE_ENV !== "test" &&
      Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
    const useEnvDefaults = !hasDbCredentials && hasEnvCredentials;
    const envPort = env.SMTP_PORT ? Number(env.SMTP_PORT) : 587;
    const validEnvPort = Number.isNaN(envPort) ? 587 : envPort;
    const envSecure = env.SMTP_SECURE === "true" || validEnvPort === 465;

    const decryptedPass = stored.passEncrypted
      ? decryptSecret(stored.passEncrypted)
      : env.NODE_ENV !== "test"
        ? env.SMTP_PASS || ""
        : "";

    return {
      mode: useEnvDefaults ? "smtp" : stored.mode,
      host: useEnvDefaults
        ? env.SMTP_HOST || "smtp.gmail.com"
        : stored.host || env.SMTP_HOST || "smtp.gmail.com",
      port: useEnvDefaults ? validEnvPort : stored.port || validEnvPort,
      secure: useEnvDefaults ? envSecure : stored.secure,
      user: useEnvDefaults
        ? env.SMTP_USER || ""
        : stored.user || (env.NODE_ENV !== "test" ? env.SMTP_USER || "" : ""),
      pass: decryptedPass,
      fromName: useEnvDefaults
        ? env.MAIL_FROM_NAME || stored.fromName || "CIC Technology & Consultancy"
        : stored.fromName || env.MAIL_FROM_NAME || "CIC Technology & Consultancy",
      fromAddress: useEnvDefaults
        ? env.MAIL_FROM_ADDRESS || stored.fromAddress || "noreply@cic.com.vn"
        : stored.fromAddress || env.MAIL_FROM_ADDRESS || "noreply@cic.com.vn",
      adminNotificationEmail: useEnvDefaults
        ? env.ADMIN_NOTIFICATION_EMAIL || stored.adminNotificationEmail || ""
        : stored.adminNotificationEmail || env.ADMIN_NOTIFICATION_EMAIL || "",
      testRedirectEmail:
        stored.testRedirectEmail ||
        (env.NODE_ENV !== "test" ? env.EMAIL_TEST_REDIRECT || "" : ""),
    };
  },

  async updateSmtpConfig(
    rawInput: unknown,
    actorName: string,
  ): Promise<SmtpPublicConfig> {
    const parsed = SmtpUpdateInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Cấu hình SMTP không hợp lệ.");
    }
    const input = parsed.data;
    const row = await getSystemSettingRepository().findByKey("smtp_config");
    const existingParsed = SmtpStoredConfigSchema.safeParse(row?.valueJson ?? {});
    const existing = existingParsed.success
      ? existingParsed.data
      : SmtpStoredConfigSchema.parse({});

    const nextPassEncrypted = isMaskedSecretPlaceholder(input.pass)
      ? existing.passEncrypted
      : encryptSecret(input.pass ?? "");

    const nextStored: SmtpStoredConfig = {
      mode: input.mode,
      host: input.host,
      port: input.port,
      secure: input.secure,
      user: input.user,
      passEncrypted: nextPassEncrypted,
      fromName: input.fromName,
      fromAddress: input.fromAddress,
      adminNotificationEmail: input.adminNotificationEmail,
      testRedirectEmail: input.testRedirectEmail,
    };

    await getSystemSettingRepository().upsert("smtp_config", nextStored, actorName);
    return this.getPublicSmtpConfig();
  },

  async getPublicCicErpConfig(): Promise<CicErpPublicConfig> {
    const row = await getSystemSettingRepository().findByKey("cic_erp_config");
    const parsed = CicErpStoredConfigSchema.safeParse(row?.valueJson ?? {});
    const stored = parsed.success
      ? parsed.data
      : CicErpStoredConfigSchema.parse({});

    return {
      enabled: stored.enabled,
      apiUrl: stored.apiUrl,
      readOnlyTokenMasked: maskSecret(stored.readOnlyTokenEncrypted),
      hasTokenConfigured: Boolean(stored.readOnlyTokenEncrypted),
      timeoutMs: stored.timeoutMs,
      syncIntervalMinutes: stored.syncIntervalMinutes,
      updatedBy: row?.updatedBy ?? null,
      updatedAt: row?.updatedAt ?? null,
    };
  },

  async updateCicErpConfig(
    rawInput: unknown,
    actorName: string,
  ): Promise<CicErpPublicConfig> {
    const parsed = CicErpUpdateInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Cấu hình kết nối CIC ERP không hợp lệ.",
      );
    }
    const input = parsed.data;
    const row = await getSystemSettingRepository().findByKey("cic_erp_config");
    const existingParsed = CicErpStoredConfigSchema.safeParse(row?.valueJson ?? {});
    const existing = existingParsed.success
      ? existingParsed.data
      : CicErpStoredConfigSchema.parse({});

    const nextTokenEncrypted = isMaskedSecretPlaceholder(input.readOnlyToken)
      ? existing.readOnlyTokenEncrypted
      : encryptSecret(input.readOnlyToken ?? "");

    const nextStored: CicErpStoredConfig = {
      enabled: input.enabled,
      apiUrl: input.apiUrl.replace(/\/+$/, ""),
      readOnlyTokenEncrypted: nextTokenEncrypted,
      timeoutMs: input.timeoutMs ?? existing.timeoutMs,
      syncIntervalMinutes: input.syncIntervalMinutes ?? existing.syncIntervalMinutes,
    };

    await getSystemSettingRepository().upsert(
      "cic_erp_config",
      nextStored,
      actorName,
    );
    return this.getPublicCicErpConfig();
  },
};
