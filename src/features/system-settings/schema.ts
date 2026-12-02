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

export const SmtpStoredConfigSchema = z.object({
  mode: z.enum(["simulated", "smtp"]).default("simulated"),
  host: z.string().default("smtp.gmail.com"),
  port: z.number().int().min(1).max(65535).default(465),
  secure: z.boolean().default(true),
  user: z.string().default(""),
  passEncrypted: z.string().default(""),
  fromName: z.string().default("CIC Technology & Consultancy"),
  fromAddress: z.string().default("noreply@cic.com.vn"),
  adminNotificationEmail: z.string().default("info@cic.com.vn"),
  testRedirectEmail: z.string().default(""),
});

export type SmtpStoredConfig = z.infer<typeof SmtpStoredConfigSchema>;

export const SmtpUpdateInputSchema = z.object({
  mode: z.enum(["simulated", "smtp"]),
  host: z.string().trim().min(1, "Vui lòng nhập SMTP Host."),
  port: z.number().int().min(1).max(65535),
  secure: z.boolean(),
  user: z.string().trim().default(""),
  pass: z.string().optional(),
  fromName: z.string().trim().min(1, "Vui lòng nhập tên người gửi."),
  fromAddress: z.string().trim().email("Địa chỉ email gửi không hợp lệ."),
  adminNotificationEmail: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || z.string().email().safeParse(v).success,
      "Email thông báo quản trị không hợp lệ.",
    )
    .default(""),
  testRedirectEmail: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || z.string().email().safeParse(v).success,
      "Email chuyển hướng kiểm thử (Test Redirect) không hợp lệ.",
    )
    .default(""),
});

export interface SmtpPublicConfig {
  mode: "simulated" | "smtp";
  host: string;
  port: number;
  secure: boolean;
  user: string;
  passMasked: string;
  hasPassConfigured: boolean;
  fromName: string;
  fromAddress: string;
  adminNotificationEmail: string;
  testRedirectEmail: string;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface SmtpRuntimeConfig {
  mode: "simulated" | "smtp";
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromAddress: string;
  adminNotificationEmail: string;
  testRedirectEmail: string;
}

export const CicErpStoredConfigSchema = z.object({
  enabled: z.boolean().default(false),
  apiUrl: z.string().default(""),
  readOnlyTokenEncrypted: z.string().default(""),
  timeoutMs: z.number().int().min(1000).max(30000).default(10000),
  syncIntervalMinutes: z.number().int().min(15).max(1440).default(60),
});

export type CicErpStoredConfig = z.infer<typeof CicErpStoredConfigSchema>;

export const CicErpUpdateInputSchema = z.object({
  enabled: z.boolean(),
  apiUrl: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^https?:\/\/.+/i.test(v),
      "URL API CIC ERP phải bắt đầu bằng http:// hoặc https:// (hoặc để trống ở chế độ Độc lập).",
    )
    .default(""),
  readOnlyToken: z.string().optional(),
  timeoutMs: z.number().int().min(1000).max(30000).optional(),
  syncIntervalMinutes: z.number().int().min(15).max(1440).optional(),
});

export interface CicErpPublicConfig {
  enabled: boolean;
  apiUrl: string;
  readOnlyTokenMasked: string;
  hasTokenConfigured: boolean;
  timeoutMs: number;
  syncIntervalMinutes: number;
  updatedBy: string | null;
  updatedAt: string | null;
}
