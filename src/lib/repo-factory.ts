import "server-only";
import { loadServerEnv } from "@/lib/env";
import type { ProductRepository } from "@/features/products/repository";
import { MockProductRepository } from "@/features/products/mock.repo";
import { DbProductRepository } from "@/features/products/db.repo";
import type { AdminUserRepository } from "@/features/admin-users/repository";
import { MockAdminUserRepository } from "@/features/admin-users/mock.repo";
import { DbAdminUserRepository } from "@/features/admin-users/db.repo";
import type { CustomerRepository } from "@/features/customers/repository";
import { MockCustomerRepository } from "@/features/customers/mock.repo";
import { DbCustomerRepository } from "@/features/customers/db.repo";
import type { CustomerContactRepository } from "@/features/customer-contacts/repository";
import { MockCustomerContactRepository } from "@/features/customer-contacts/mock.repo";
import { DbCustomerContactRepository } from "@/features/customer-contacts/db.repo";

let cachedProductRepo: ProductRepository | null = null;
let cachedAdminUserRepo: AdminUserRepository | null = null;
let cachedCustomerRepo: CustomerRepository | null = null;
let cachedCustomerContactRepo: CustomerContactRepository | null = null;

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

export function resetRepositoriesForTest(): void {
  cachedProductRepo = null;
  cachedAdminUserRepo = null;
  cachedCustomerRepo = null;
  cachedCustomerContactRepo = null;
}
