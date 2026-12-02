import "server-only";
import type { CreateKeyCheckLogInput, KeyCheckLog } from "./schema";
import type { KeyCheckLogRepository } from "./repository";

export class DbKeyCheckLogRepository implements KeyCheckLogRepository {
  async findByLicenseKeyId(
    _licenseKeyId: string,
    _limit?: number,
  ): Promise<KeyCheckLog[]> {
    throw new Error(
      "[DbKeyCheckLogRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.key_check_logs (Mốc 5.4B).",
    );
  }

  async findAll(_limit?: number): Promise<KeyCheckLog[]> {
    throw new Error(
      "[DbKeyCheckLogRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.key_check_logs (Mốc 5.4B).",
    );
  }

  async create(_input: CreateKeyCheckLogInput): Promise<KeyCheckLog> {
    throw new Error(
      "[DbKeyCheckLogRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.key_check_logs (Mốc 5.4B).",
    );
  }
}
