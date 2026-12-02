import "server-only";
import { loadServerEnv } from "@/lib/env";
import type { ProductRepository } from "@/features/products/repository";
import {
  MockProductRepository,
  resetMockProductsStoreForTest,
} from "@/features/products/mock.repo";
import { DbProductRepository } from "@/features/products/db.repo";
import type { AdminUserRepository } from "@/features/admin-users/repository";
import { MockAdminUserRepository } from "@/features/admin-users/mock.repo";
import { DbAdminUserRepository } from "@/features/admin-users/db.repo";
import type { CustomerRepository } from "@/features/customers/repository";
import {
  MockCustomerRepository,
  resetMockCustomersStoreForTest,
} from "@/features/customers/mock.repo";
import { DbCustomerRepository } from "@/features/customers/db.repo";
import type { CustomerContactRepository } from "@/features/customer-contacts/repository";
import {
  MockCustomerContactRepository,
  resetMockContactsStoreForTest,
} from "@/features/customer-contacts/mock.repo";
import { DbCustomerContactRepository } from "@/features/customer-contacts/db.repo";
import type { CatalogRepository } from "@/features/catalogs/repository";
import { MockCatalogRepository } from "@/features/catalogs/mock.repo";
import { DbCatalogRepository } from "@/features/catalogs/db.repo";
import type { ContractRepository } from "@/features/contracts/repository";
import {
  MockContractRepository,
  resetMockContractsStoreForTest,
} from "@/features/contracts/mock.repo";
import { DbContractRepository } from "@/features/contracts/db.repo";
import type { KeyPoolRepository } from "@/features/key-pool/repository";
import {
  MockKeyPoolRepository,
  resetMockKeyPoolStoreForTest,
} from "@/features/key-pool/mock.repo";
import { DbKeyPoolRepository } from "@/features/key-pool/db.repo";
import type { LicenseKeyRepository } from "@/features/license-keys/repository";
import {
  MockLicenseKeyRepository,
  resetMockLicenseKeysStoreForTest,
} from "@/features/license-keys/mock.repo";
import { DbLicenseKeyRepository } from "@/features/license-keys/db.repo";
import type { HandoverDocumentRepository } from "@/features/handover-documents/repository";
import {
  MockHandoverDocumentRepository,
  resetMockHandoverDocsStoreForTest,
} from "@/features/handover-documents/mock.repo";
import { DbHandoverDocumentRepository } from "@/features/handover-documents/db.repo";
import type { SupportRequestRepository } from "@/features/support-requests/repository";
import {
  MockSupportRequestRepository,
  resetMockSupportRequestsStoreForTest,
} from "@/features/support-requests/mock.repo";
import { DbSupportRequestRepository } from "@/features/support-requests/db.repo";
import type { SystemSettingRepository } from "@/features/system-settings/repository";
import {
  MockSystemSettingRepository,
  resetMockSystemSettingsStoreForTest,
} from "@/features/system-settings/mock.repo";
import { DbSystemSettingRepository } from "@/features/system-settings/db.repo";
import type { KeyCheckLogRepository } from "@/features/key-check-logs/repository";
import {
  MockKeyCheckLogRepository,
  resetMockKeyCheckLogsStoreForTest,
} from "@/features/key-check-logs/mock.repo";
import { DbKeyCheckLogRepository } from "@/features/key-check-logs/db.repo";
import type { IntegrationSyncLogRepository } from "@/features/integration-sync-logs/repository";
import {
  MockIntegrationSyncLogRepository,
  resetMockIntegrationSyncLogsStoreForTest,
} from "@/features/integration-sync-logs/mock.repo";
import { DbIntegrationSyncLogRepository } from "@/features/integration-sync-logs/db.repo";
import type { EmailTemplateRepository } from "@/features/email-templates/repository";
import {
  MockEmailTemplateRepository,
  resetMockEmailTemplatesStoreForTest,
} from "@/features/email-templates/mock.repo";
import { DbEmailTemplateRepository } from "@/features/email-templates/db.repo";
import type { AlertRuleRepository } from "@/features/alert-rules/repository";
import {
  MockAlertRuleRepository,
  resetMockAlertRulesStoreForTest,
} from "@/features/alert-rules/mock.repo";
import { DbAlertRuleRepository } from "@/features/alert-rules/db.repo";
import type { EmailLogRepository } from "@/features/email-logs/repository";
import {
  MockEmailLogRepository,
  resetMockEmailLogsStoreForTest,
} from "@/features/email-logs/mock.repo";
import { DbEmailLogRepository } from "@/features/email-logs/db.repo";
import type { AuditLogRepository } from "@/features/audit-logs/repository";
import {
  MockAuditLogRepository,
  resetMockAuditLogsStoreForTest,
} from "@/features/audit-logs/mock.repo";
import { DbAuditLogRepository } from "@/features/audit-logs/db.repo";

let cachedProductRepo: ProductRepository | null = null;
let cachedAdminUserRepo: AdminUserRepository | null = null;
let cachedCustomerRepo: CustomerRepository | null = null;
let cachedCustomerContactRepo: CustomerContactRepository | null = null;
let cachedCatalogRepo: CatalogRepository | null = null;
let cachedContractRepo: ContractRepository | null = null;
let cachedKeyPoolRepo: KeyPoolRepository | null = null;
let cachedLicenseKeyRepo: LicenseKeyRepository | null = null;
let cachedHandoverDocRepo: HandoverDocumentRepository | null = null;
let cachedSupportRequestRepo: SupportRequestRepository | null = null;
let cachedSystemSettingRepo: SystemSettingRepository | null = null;
let cachedKeyCheckLogRepo: KeyCheckLogRepository | null = null;
let cachedIntegrationSyncLogRepo: IntegrationSyncLogRepository | null = null;
let cachedEmailTemplateRepo: EmailTemplateRepository | null = null;
let cachedAlertRuleRepo: AlertRuleRepository | null = null;
let cachedEmailLogRepo: EmailLogRepository | null = null;
let cachedAuditLogRepo: AuditLogRepository | null = null;

export function getProductRepository(): ProductRepository {
  if (cachedProductRepo) return cachedProductRepo;
  const env = loadServerEnv();
  cachedProductRepo =
    env.DATA_SOURCE === "db" ? new DbProductRepository() : new MockProductRepository();
  return cachedProductRepo;
}

export function getAdminUserRepository(): AdminUserRepository {
  if (cachedAdminUserRepo) return cachedAdminUserRepo;
  const env = loadServerEnv();
  cachedAdminUserRepo =
    env.DATA_SOURCE === "db"
      ? new DbAdminUserRepository()
      : new MockAdminUserRepository();
  return cachedAdminUserRepo;
}

export function getCustomerRepository(): CustomerRepository {
  if (cachedCustomerRepo) return cachedCustomerRepo;
  const env = loadServerEnv();
  cachedCustomerRepo =
    env.DATA_SOURCE === "db" ? new DbCustomerRepository() : new MockCustomerRepository();
  return cachedCustomerRepo;
}

export function getCustomerContactRepository(): CustomerContactRepository {
  if (cachedCustomerContactRepo) return cachedCustomerContactRepo;
  const env = loadServerEnv();
  cachedCustomerContactRepo =
    env.DATA_SOURCE === "db"
      ? new DbCustomerContactRepository()
      : new MockCustomerContactRepository();
  return cachedCustomerContactRepo;
}

export function getCatalogRepository(): CatalogRepository {
  if (cachedCatalogRepo) return cachedCatalogRepo;
  const env = loadServerEnv();
  cachedCatalogRepo =
    env.DATA_SOURCE === "db" ? new DbCatalogRepository() : new MockCatalogRepository();
  return cachedCatalogRepo;
}

export function getContractRepository(): ContractRepository {
  if (cachedContractRepo) return cachedContractRepo;
  const env = loadServerEnv();
  cachedContractRepo =
    env.DATA_SOURCE === "db" ? new DbContractRepository() : new MockContractRepository();
  return cachedContractRepo;
}

export function getKeyPoolRepository(): KeyPoolRepository {
  if (cachedKeyPoolRepo) return cachedKeyPoolRepo;
  const env = loadServerEnv();
  cachedKeyPoolRepo =
    env.DATA_SOURCE === "db" ? new DbKeyPoolRepository() : new MockKeyPoolRepository();
  return cachedKeyPoolRepo;
}

export function getLicenseKeyRepository(): LicenseKeyRepository {
  if (cachedLicenseKeyRepo) return cachedLicenseKeyRepo;
  const env = loadServerEnv();
  cachedLicenseKeyRepo =
    env.DATA_SOURCE === "db"
      ? new DbLicenseKeyRepository()
      : new MockLicenseKeyRepository();
  return cachedLicenseKeyRepo;
}

export function getHandoverDocumentRepository(): HandoverDocumentRepository {
  if (cachedHandoverDocRepo) return cachedHandoverDocRepo;
  const env = loadServerEnv();
  cachedHandoverDocRepo =
    env.DATA_SOURCE === "db"
      ? new DbHandoverDocumentRepository()
      : new MockHandoverDocumentRepository();
  return cachedHandoverDocRepo;
}

export function getSupportRequestRepository(): SupportRequestRepository {
  if (cachedSupportRequestRepo) return cachedSupportRequestRepo;
  const env = loadServerEnv();
  cachedSupportRequestRepo =
    env.DATA_SOURCE === "db"
      ? new DbSupportRequestRepository()
      : new MockSupportRequestRepository();
  return cachedSupportRequestRepo;
}

export function getSystemSettingRepository(): SystemSettingRepository {
  if (cachedSystemSettingRepo) return cachedSystemSettingRepo;
  const env = loadServerEnv();
  cachedSystemSettingRepo =
    env.DATA_SOURCE === "db"
      ? new DbSystemSettingRepository()
      : new MockSystemSettingRepository();
  return cachedSystemSettingRepo;
}

export function getKeyCheckLogRepository(): KeyCheckLogRepository {
  if (cachedKeyCheckLogRepo) return cachedKeyCheckLogRepo;
  const env = loadServerEnv();
  cachedKeyCheckLogRepo =
    env.DATA_SOURCE === "db"
      ? new DbKeyCheckLogRepository()
      : new MockKeyCheckLogRepository();
  return cachedKeyCheckLogRepo;
}

export function getIntegrationSyncLogRepository(): IntegrationSyncLogRepository {
  if (cachedIntegrationSyncLogRepo) return cachedIntegrationSyncLogRepo;
  const env = loadServerEnv();
  cachedIntegrationSyncLogRepo =
    env.DATA_SOURCE === "db"
      ? new DbIntegrationSyncLogRepository()
      : new MockIntegrationSyncLogRepository();
  return cachedIntegrationSyncLogRepo;
}

export function getEmailTemplateRepository(): EmailTemplateRepository {
  if (cachedEmailTemplateRepo) return cachedEmailTemplateRepo;
  const env = loadServerEnv();
  cachedEmailTemplateRepo =
    env.DATA_SOURCE === "db"
      ? new DbEmailTemplateRepository()
      : new MockEmailTemplateRepository();
  return cachedEmailTemplateRepo;
}

export function getAlertRuleRepository(): AlertRuleRepository {
  if (cachedAlertRuleRepo) return cachedAlertRuleRepo;
  const env = loadServerEnv();
  cachedAlertRuleRepo =
    env.DATA_SOURCE === "db"
      ? new DbAlertRuleRepository()
      : new MockAlertRuleRepository();
  return cachedAlertRuleRepo;
}

export function getEmailLogRepository(): EmailLogRepository {
  if (cachedEmailLogRepo) return cachedEmailLogRepo;
  const env = loadServerEnv();
  cachedEmailLogRepo =
    env.DATA_SOURCE === "db"
      ? new DbEmailLogRepository()
      : new MockEmailLogRepository();
  return cachedEmailLogRepo;
}

export function getAuditLogRepository(): AuditLogRepository {
  if (cachedAuditLogRepo) return cachedAuditLogRepo;
  const env = loadServerEnv();
  cachedAuditLogRepo =
    env.DATA_SOURCE === "db"
      ? new DbAuditLogRepository()
      : new MockAuditLogRepository();
  return cachedAuditLogRepo;
}

export function resetRepositoriesForTest(): void {
  cachedProductRepo = null;
  cachedAdminUserRepo = null;
  cachedCustomerRepo = null;
  cachedCustomerContactRepo = null;
  cachedCatalogRepo = null;
  cachedContractRepo = null;
  cachedKeyPoolRepo = null;
  cachedLicenseKeyRepo = null;
  cachedHandoverDocRepo = null;
  cachedSupportRequestRepo = null;
  cachedSystemSettingRepo = null;
  cachedKeyCheckLogRepo = null;
  cachedIntegrationSyncLogRepo = null;
  cachedEmailTemplateRepo = null;
  cachedAlertRuleRepo = null;
  cachedEmailLogRepo = null;
  cachedAuditLogRepo = null;
  resetMockProductsStoreForTest();
  resetMockCustomersStoreForTest();
  resetMockContactsStoreForTest();
  resetMockContractsStoreForTest();
  resetMockKeyPoolStoreForTest();
  resetMockLicenseKeysStoreForTest();
  resetMockHandoverDocsStoreForTest();
  resetMockSupportRequestsStoreForTest();
  resetMockSystemSettingsStoreForTest();
  resetMockKeyCheckLogsStoreForTest();
  resetMockIntegrationSyncLogsStoreForTest();
  resetMockEmailTemplatesStoreForTest();
  resetMockAlertRulesStoreForTest();
  resetMockEmailLogsStoreForTest();
  resetMockAuditLogsStoreForTest();
}
