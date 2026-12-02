import type { CreateKeyCheckLogInput, KeyCheckLog } from "./schema";

export interface KeyCheckLogRepository {
  findByLicenseKeyId(licenseKeyId: string, limit?: number): Promise<KeyCheckLog[]>;
  findAll(limit?: number): Promise<KeyCheckLog[]>;
  create(input: CreateKeyCheckLogInput): Promise<KeyCheckLog>;
}
