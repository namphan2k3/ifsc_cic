import "server-only";
import type { AlertRule } from "./schema";
import type { AlertRuleRepository, AlertRuleWritePayload } from "./repository";

export class DbAlertRuleRepository implements AlertRuleRepository {
  async findAll(): Promise<AlertRule[]> {
    throw new Error(
      "[DbAlertRuleRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.alert_rules (Mốc 5.4B).",
    );
  }

  async findById(_id: string): Promise<AlertRule | null> {
    throw new Error(
      "[DbAlertRuleRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.alert_rules (Mốc 5.4B).",
    );
  }

  async create(_input: AlertRuleWritePayload): Promise<AlertRule> {
    throw new Error(
      "[DbAlertRuleRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.alert_rules (Mốc 5.4B).",
    );
  }

  async update(_id: string, _input: AlertRuleWritePayload): Promise<AlertRule> {
    throw new Error(
      "[DbAlertRuleRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.alert_rules (Mốc 5.4B).",
    );
  }

  async delete(_id: string): Promise<void> {
    throw new Error(
      "[DbAlertRuleRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.alert_rules (Mốc 5.4B).",
    );
  }
}
