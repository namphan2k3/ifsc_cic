import type {
  DispatchKeyRef,
  EmailAlertDispatch,
  EmailLog,
  EmailLogStatus,
  EmailTriggerType,
} from "./schema";

export interface EmailLogFilter {
  status?: EmailLogStatus | "all";
  triggerType?: EmailTriggerType | "all";
  customerId?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
}

export interface CreateEmailLogEntry {
  customerId: string | null;
  templateId: string | null;
  alertRuleId: string | null;
  recipientTo: string;
  recipientCc: string | null;
  subject: string;
  bodyHtml: string;
  triggerType: EmailTriggerType;
  triggerMilestoneDays: number | null;
  status?: EmailLogStatus;
  errorMessage?: string | null;
}

export interface EmailLogRepository {
  findAll(filter?: EmailLogFilter, limit?: number): Promise<EmailLog[]>;
  findById(id: string): Promise<EmailLog | null>;
  /**
   * Atomically creates `email_logs` row and (optionally) links `email_alert_dispatches`
   * in 1 transaction (`BR-5.3.2`).
   */
  createWithDispatches(
    entry: CreateEmailLogEntry,
    dispatches?: DispatchKeyRef[],
  ): Promise<EmailLog>;
  markResult(
    id: string,
    patch: {
      status: EmailLogStatus;
      retryCount?: number;
      errorMessage: string | null;
      sentAt?: string | null;
      subject?: string;
      recipientTo?: string;
    },
  ): Promise<EmailLog>;
  hasDispatch(ref: DispatchKeyRef): Promise<boolean>;
  listDispatches(): Promise<EmailAlertDispatch[]>;
  deleteLogAndDispatches(id: string): Promise<void>;
}
