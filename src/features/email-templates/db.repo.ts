import "server-only";
import type { EmailTemplate, UpdateEmailTemplateInput } from "./schema";
import type { EmailTemplateRepository } from "./repository";

export class DbEmailTemplateRepository implements EmailTemplateRepository {
  async findAll(): Promise<EmailTemplate[]> {
    throw new Error(
      "[DbEmailTemplateRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.email_templates (Mốc 5.4B).",
    );
  }

  async findById(_id: string): Promise<EmailTemplate | null> {
    throw new Error(
      "[DbEmailTemplateRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.email_templates (Mốc 5.4B).",
    );
  }

  async findByCode(_code: string): Promise<EmailTemplate | null> {
    throw new Error(
      "[DbEmailTemplateRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.email_templates (Mốc 5.4B).",
    );
  }

  async update(_id: string, _input: UpdateEmailTemplateInput): Promise<EmailTemplate> {
    throw new Error(
      "[DbEmailTemplateRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.email_templates (Mốc 5.4B).",
    );
  }

  async resetSystemDefault(_id: string): Promise<EmailTemplate> {
    throw new Error(
      "[DbEmailTemplateRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.email_templates (Mốc 5.4B).",
    );
  }
}
