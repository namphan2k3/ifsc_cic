import { z } from "zod";

export const SystemSettingKeyEnum = z.enum([
  "vendor_api_config",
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

export const VendorApiStoredConfigSchema = z.object({
  enabled: z.boolean().default(false),
  mode: z.enum(["sandbox", "live"]).default("sandbox"),
  baseUrl: z.string().default(""),
  accessKeyIdEncrypted: z.string().default(""),
  accessKeySecretEncrypted: z.string().default(""),
  timeoutMs: z.number().int().min(1000).max(30000).default(8000),
  batchLimit: z.number().int().min(10).max(500).default(200),
  concurrency: z.number().int().min(1).max(10).default(5),
});

export type VendorApiStoredConfig = z.infer<typeof VendorApiStoredConfigSchema>;

export const VendorApiUpdateInputSchema = z.object({
  enabled: z.boolean(),
  mode: z.enum(["sandbox", "live"]),
  baseUrl: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^https?:\/\/.+/i.test(v),
      "URL OpenAPI hãng phải bắt đầu bằng http:// hoặc https:// (hoặc để trống nếu chưa dùng).",
    )
    .default(""),
  accessKeyId: z.string().optional(),
  accessKeySecret: z.string().optional(),
  timeoutMs: z.number().int().min(1000).max(30000).optional(),
  batchLimit: z.number().int().min(10).max(500).optional(),
  concurrency: z.number().int().min(1).max(10).optional(),
});

export interface VendorApiPublicConfig {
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
