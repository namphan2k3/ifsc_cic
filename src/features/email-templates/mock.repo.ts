import "server-only";
import seedData from "@/mocks/data/email-templates.json";
import {
  EmailTemplateSchema,
  type EmailTemplate,
  type UpdateEmailTemplateInput,
} from "./schema";
import type { EmailTemplateRepository } from "./repository";

const GLOBAL_STORE_KEY = "__CIC_LMS_MOCK_EMAIL_TEMPLATES__";

function parseSeed(): EmailTemplate[] {
  return (seedData as unknown[]).map((row) => EmailTemplateSchema.parse(row));
}

function loadStore(): EmailTemplate[] {
  const g = globalThis as Record<string, unknown>;
  if (!g[GLOBAL_STORE_KEY]) {
    g[GLOBAL_STORE_KEY] = parseSeed();
  }
  return g[GLOBAL_STORE_KEY] as EmailTemplate[];
}

export function resetMockEmailTemplatesStoreForTest(): void {
  const g = globalThis as Record<string, unknown>;
  g[GLOBAL_STORE_KEY] = parseSeed();
}

export class MockEmailTemplateRepository implements EmailTemplateRepository {
  async findAll(): Promise<EmailTemplate[]> {
    return loadStore().map((item) => structuredClone(item));
  }

  async findById(id: string): Promise<EmailTemplate | null> {
    const found = loadStore().find((item) => item.id === id);
    return found ? structuredClone(found) : null;
  }

  async findByCode(code: string): Promise<EmailTemplate | null> {
    const found = loadStore().find((item) => item.code === code);
    return found ? structuredClone(found) : null;
  }

  async update(
    id: string,
    input: UpdateEmailTemplateInput,
  ): Promise<EmailTemplate> {
    const store = loadStore();
    const idx = store.findIndex((item) => item.id === id);
    const existing = idx >= 0 ? store[idx] : undefined;
    if (!existing) {
      throw new Error("Không tìm thấy mẫu email tương ứng.");
    }
    const updated: EmailTemplate = {
      ...existing,
      name: input.name,
      subjectTemplate: input.subjectTemplate,
      bodyHtmlTemplate: input.bodyHtmlTemplate,
      isActive: input.isActive,
      updatedAt: new Date().toISOString(),
    };
    store[idx] = updated;
    return structuredClone(updated);
  }

  async resetSystemDefault(id: string): Promise<EmailTemplate> {
    const defaults = parseSeed();
    const fallback = defaults.find((item) => item.id === id);
    if (!fallback) {
      throw new Error("Mẫu này không có bản mặc định hệ thống để khôi phục.");
    }
    const store = loadStore();
    const idx = store.findIndex((item) => item.id === id);
    if (idx < 0) {
      throw new Error("Không tìm thấy mẫu email để khôi phục.");
    }
    const restored: EmailTemplate = {
      ...fallback,
      updatedAt: new Date().toISOString(),
    };
    store[idx] = restored;
    return structuredClone(restored);
  }
}
