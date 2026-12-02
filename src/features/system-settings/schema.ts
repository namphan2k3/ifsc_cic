import { z } from "zod";

export const SystemSettingKeyEnum = z.enum([
  "vendor_gstarcad_config",
  "smtp_config",
  "cic_erp_config",
  "cron_config",
]);

export type SystemSettingKey = z.infer<typeof SystemSettingKeyEnum>;

export const SystemSettingRecordSchema = z.object({
  key: SystemSettingKeyEnum,
  valueJson: z.record(z.unknown()),
  updatedBy: z.string().nullable(),
  updatedAt: z.string(),
});

export type SystemSettingRecord = z.infer<typeof SystemSettingRecordSchema>;

export const VendorGstarCadStoredConfigSchema = z.object({
  enabled: z.boolean().default(true),
  mode: z.enum(["sandbox", "live"]).default("sandbox"),
  baseUrl: z.string().url().default("https://openapi.gstarcad.net"),
  accessKeyIdEncrypted: z.string().default(""),
  accessKeySecretEncrypted: z.string().default(""),
  timeoutMs: z.number().int().min(1000).max(30000).default(8000),
  batchLimit: z.number().int().min(10).max(500).default(200),
  concurrency: z.number().int().min(1).max(10).default(5),
});

export type VendorGstarCadStoredConfig = z.infer<
  typeof VendorGstarCadStoredConfigSchema
>;

export const VendorGstarCadUpdateInputSchema = z.object({
  enabled: z.boolean(),
  mode: z.enum(["sandbox", "live"]),
  baseUrl: z.string().trim().url("URL OpenAPI hãng không hợp lệ."),
  accessKeyId: z.string().optional(),
  accessKeySecret: z.string().optional(),
  timeoutMs: z.number().int().min(1000).max(30000).optional(),
  batchLimit: z.number().int().min(10).max(500).optional(),
  concurrency: z.number().int().min(1).max(10).optional(),
});

export interface VendorGstarCadPublicConfig {
  enabled: boolean;
  mode: "sandbox" | "live";
  baseUrl: string;
  accessKeyIdMasked: string;
  accessKeySecretMasked: string;
  hasAccessKeyIdConfigured: boolean;
  hasAccessKeySecretConfigured: boolean;
  timeoutMs: number;
  batchLimit: number;
  concurrency: number;
  updatedBy: string | null;
  updatedAt: string | null;
}
