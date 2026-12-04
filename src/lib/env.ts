import "server-only";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATA_SOURCE: z.enum(["mock", "db"]).default("mock"),
  ALLOW_PREVIEW_MOCK: z.enum(["true", "false"]).default("false"),
  DATABASE_URL: z.string().optional(),
  DATABASE_SSL: z.enum(["true", "false"]).optional(),
  DATABASE_POOL_MODE: z.enum(["auto", "transaction", "session"]).default("auto"),
  DB_SCHEMA: z.string().default("cic_license"),
  ADMIN_SESSION_SECRET: z
    .string()
    .default("dev-only-admin-session-secret-change-in-production-32chars"),
  PORTAL_SESSION_SECRET: z
    .string()
    .default("dev-only-portal-session-secret-change-in-production-32chars"),
  SETTINGS_ENCRYPTION_KEY: z
    .string()
    .default("dev-only-aes256-settings-key-change-in-prod-32chars"),
  CRON_SECRET: z.string().default("dev-only-cron-job-bearer-secret"),
  PORTAL_HOSTNAME: z.string().default("qlkh.cic.com.vn"),
  CIC_ERP_API_BASE_URL: z.string().optional(),
  CIC_ERP_READONLY_TOKEN: z.string().optional(),
  TAX_LOOKUP_PROVIDER: z.enum(["auto", "casso", "vietqr", "none"]).default("auto"),
  CASSO_IDKIT_BASE_URL: z.string().optional(),
  CASSO_IDKIT_APP_ID: z.string().optional(),
  CASSO_IDKIT_APP_SECRET: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().optional(),
  SMTP_SECURE: z.string().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM_NAME: z.string().optional(),
  MAIL_FROM_ADDRESS: z.string().optional(),
  ADMIN_NOTIFICATION_EMAIL: z.string().optional(),
  EMAIL_TEST_REDIRECT: z.string().optional(),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadServerEnv(rawEnv: NodeJS.ProcessEnv = process.env): AppEnv {
  const normalizedEnv: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(rawEnv)) {
    normalizedEnv[key] = typeof value === "string" ? value.trim() : value;
  }

  const parsed = EnvSchema.parse(normalizedEnv);
  const resolvedDatabaseUrl =
    parsed.DATABASE_URL ||
    normalizedEnv.POSTGRES_URL ||
    normalizedEnv.POSTGRES_PRISMA_URL ||
    normalizedEnv.POSTGRES_URL_NON_POOLING;
  const resolvedEnv: AppEnv = {
    ...parsed,
    DATABASE_URL: resolvedDatabaseUrl || undefined,
  };
  const isBuildPhase = normalizedEnv.NEXT_PHASE === "phase-production-build";
  const isExplicitPreviewMock = resolvedEnv.ALLOW_PREVIEW_MOCK === "true";

  if (resolvedEnv.NODE_ENV === "production" && !isBuildPhase && !isExplicitPreviewMock) {
    if (resolvedEnv.DATA_SOURCE !== "db") {
      throw new Error("[FATAL ENV] Production environment strictly requires DATA_SOURCE=db.");
    }
    if (!resolvedEnv.DATABASE_URL) {
      throw new Error("[FATAL ENV] Production environment requires DATABASE_URL.");
    }
    if (
      resolvedEnv.ADMIN_SESSION_SECRET.startsWith("dev-only-") ||
      resolvedEnv.ADMIN_SESSION_SECRET.length < 32
    ) {
      throw new Error("[FATAL ENV] ADMIN_SESSION_SECRET must be >= 32 secure characters in production.");
    }
    if (
      resolvedEnv.PORTAL_SESSION_SECRET.startsWith("dev-only-") ||
      resolvedEnv.PORTAL_SESSION_SECRET.length < 32 ||
      resolvedEnv.PORTAL_SESSION_SECRET === resolvedEnv.ADMIN_SESSION_SECRET
    ) {
      throw new Error(
        "[FATAL ENV] PORTAL_SESSION_SECRET must be >= 32 secure characters and distinct from ADMIN_SESSION_SECRET.",
      );
    }
  }

  return resolvedEnv;
}
