import type { AlertRule, AlertRuleType } from "./schema";

export interface AlertRuleWritePayload {
  name: string;
  ruleType: AlertRuleType;
  offsetDays: number;
  templateId: string;
  notifyCustomer: boolean;
  notifySaleOwner: boolean;
  ccEmails: string | null;
  isActive: boolean;
}

export interface AlertRuleRepository {
  findAll(): Promise<AlertRule[]>;
  findById(id: string): Promise<AlertRule | null>;
  create(input: AlertRuleWritePayload): Promise<AlertRule>;
  update(id: string, input: AlertRuleWritePayload): Promise<AlertRule>;
  delete(id: string): Promise<void>;
}
