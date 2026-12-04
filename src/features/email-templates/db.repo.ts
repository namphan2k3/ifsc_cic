import "server-only";
import defaultTemplatesSeed from "@/mocks/data/email-templates.json";
import { dbQuery, dbQueryOne } from "@/lib/db/pool";
import {
  EmailTemplateSchema,
  type EmailTemplate,
  type UpdateEmailTemplateInput,
} from "./schema";
import type { EmailTemplateRepository } from "./repository";

interface EmailTemplateDbRow {
  id: string;
  code: string;
  name: string;
  template_type: string;
  is_system_template: boolean;
  subject_template: string;
  body_html_template: string;
  is_active: boolean;
  updated_at: Date | string;
}

function toEmailTemplate(row: EmailTemplateDbRow): EmailTemplate {
  return EmailTemplateSchema.parse({
    id: row.id,
    code: row.code,
    name: row.name,
    templateType: row.template_type,
    isSystemTemplate: row.is_system_template ?? false,
    subjectTemplate: row.subject_template,
    bodyHtmlTemplate: row.body_html_template,
    isActive: row.is_active,
    updatedAt:
      row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

export class DbEmailTemplateRepository implements EmailTemplateRepository {
  async findAll(): Promise<EmailTemplate[]> {
    const res = await dbQuery<EmailTemplateDbRow>(
      `SELECT *
       FROM cic_license.email_templates
       ORDER BY is_system_template DESC, code ASC`,
    );
    return res.rows.map(toEmailTemplate);
  }

  async findById(id: string): Promise<EmailTemplate | null> {
    const row = await dbQueryOne<EmailTemplateDbRow>(
      "SELECT * FROM cic_license.email_templates WHERE id = $1",
      [id],
    );
    return row ? toEmailTemplate(row) : null;
  }

  async findByCode(code: string): Promise<EmailTemplate | null> {
    const row = await dbQueryOne<EmailTemplateDbRow>(
      "SELECT * FROM cic_license.email_templates WHERE code = $1 LIMIT 1",
      [code],
    );
    return row ? toEmailTemplate(row) : null;
  }

  async update(
    id: string,
    input: UpdateEmailTemplateInput,
  ): Promise<EmailTemplate> {
    const row = await dbQueryOne<EmailTemplateDbRow>(
      `UPDATE cic_license.email_templates
       SET name = $1,
           subject_template = $2,
           body_html_template = $3,
           is_active = $4,
           updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [
        input.name,
        input.subjectTemplate,
        input.bodyHtmlTemplate,
        input.isActive,
        id,
      ],
    );
    if (!row) {
      throw new Error("Không tìm thấy mẫu email tương ứng.");
    }
    return toEmailTemplate(row);
  }

  async resetSystemDefault(id: string): Promise<EmailTemplate> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new Error("Không tìm thấy mẫu email để khôi phục.");
    }

    const defaults = (defaultTemplatesSeed as unknown[]).map((row) =>
      EmailTemplateSchema.parse(row),
    );
    const fallback = defaults.find(
      (item) => item.id === id || item.code === existing.code,
    );
    if (!fallback) {
      throw new Error("Mẫu này không có bản mặc định hệ thống để khôi phục.");
    }

    const row = await dbQueryOne<EmailTemplateDbRow>(
      `UPDATE cic_license.email_templates
       SET name = $1,
           subject_template = $2,
           body_html_template = $3,
           is_active = $4,
           updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [
        fallback.name,
        fallback.subjectTemplate,
        fallback.bodyHtmlTemplate,
        fallback.isActive,
        id,
      ],
    );
    if (!row) {
      throw new Error("Không tìm thấy mẫu email để khôi phục.");
    }
    return toEmailTemplate(row);
  }
}
