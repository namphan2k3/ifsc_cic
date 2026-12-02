import "server-only";
import type {
  DispatchKeyRef,
  EmailAlertDispatch,
  EmailLog,
  EmailLogStatus,
} from "./schema";
import type {
  CreateEmailLogEntry,
  EmailLogFilter,
  EmailLogRepository,
} from "./repository";

export class DbEmailLogRepository implements EmailLogRepository {
  async findAll(_filter?: EmailLogFilter, _limit?: number): Promise<EmailLog[]> {
    throw new Error(
      "[DbEmailLogRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.email_logs (Mốc 5.4B).",
    );
  }

  async findById(_id: string): Promise<EmailLog | null> {
    throw new Error(
      "[DbEmailLogRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.email_logs (Mốc 5.4B).",
    );
  }

  async createWithDispatches(
    _entry: CreateEmailLogEntry,
    _dispatches?: DispatchKeyRef[],
  ): Promise<EmailLog> {
    throw new Error(
      "[DbEmailLogRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.email_logs (Mốc 5.4B).",
    );
  }

  async markResult(
    _id: string,
    _patch: {
      status: EmailLogStatus;
      retryCount?: number;
      errorMessage: string | null;
      sentAt?: string | null;
      subject?: string;
      recipientTo?: string;
    },
  ): Promise<EmailLog> {
    throw new Error(
      "[DbEmailLogRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.email_logs (Mốc 5.4B).",
    );
  }

  async hasDispatch(_ref: DispatchKeyRef): Promise<boolean> {
    throw new Error(
      "[DbEmailLogRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.email_alert_dispatches (Mốc 5.4B).",
    );
  }

  async listDispatches(): Promise<EmailAlertDispatch[]> {
    throw new Error(
      "[DbEmailLogRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.email_alert_dispatches (Mốc 5.4B).",
    );
  }

  async deleteLogAndDispatches(_id: string): Promise<void> {
    throw new Error(
      "[DbEmailLogRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.email_logs (Mốc 5.4B).",
    );
  }
}
