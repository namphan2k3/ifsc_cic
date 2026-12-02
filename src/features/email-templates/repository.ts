import type { EmailTemplate, UpdateEmailTemplateInput } from "./schema";

export interface EmailTemplateRepository {
  findAll(): Promise<EmailTemplate[]>;
  findById(id: string): Promise<EmailTemplate | null>;
  findByCode(code: string): Promise<EmailTemplate | null>;
  update(id: string, input: UpdateEmailTemplateInput): Promise<EmailTemplate>;
  resetSystemDefault(id: string): Promise<EmailTemplate>;
}
