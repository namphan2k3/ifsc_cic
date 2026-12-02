import { z } from "zod";

export const SyncModeEnum = z.enum(["manual", "scheduled"]);
export type SyncMode = z.infer<typeof SyncModeEnum>;

export const SyncStatusEnum = z.enum(["running", "success", "partial", "failed"]);
export type SyncStatus = z.infer<typeof SyncStatusEnum>;

export const IntegrationSyncLogSchema = z.object({
  id: z.string().uuid(),
  provider: z.string().min(1),
  syncMode: SyncModeEnum,
  status: SyncStatusEnum,
  recordsProcessed: z.number().int().nonnegative(),
  recordsCreated: z.number().int().nonnegative(),
  recordsUpdated: z.number().int().nonnegative(),
  errorDetails: z.record(z.unknown()).nullable(),
  triggeredBy: z.string().nullable(),
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
});

export type IntegrationSyncLog = z.infer<typeof IntegrationSyncLogSchema>;

export class SyncAlreadyRunningError extends Error {
  readonly statusCode = 409;
  constructor(provider: string) {
    super(
      `Tác vụ đồng bộ (${provider}) hiện đang chạy. Vui lòng chờ phiên hiện tại hoàn tất.`,
    );
    this.name = "SyncAlreadyRunningError";
  }
}
