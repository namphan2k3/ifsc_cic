import "server-only";
import { createVendorOpenApiAdapter } from "@/lib/integrations/vendor-api";
import { computeEffectiveVendorStatus } from "@/lib/license-status";
import {
  getKeyCheckLogRepository,
  getKeyPoolRepository,
  getLicenseKeyRepository,
  getProductRepository,
} from "@/lib/repo-factory";
import { systemSettingsService } from "@/features/system-settings/service";
import { licenseKeysService } from "@/features/license-keys/service";
import { keyPoolService } from "@/features/key-pool/service";
import type { LicenseKeyListItem } from "@/features/license-keys/schema";
import type { KeyPoolListItem } from "@/features/key-pool/schema";
import {
  VendorCheckBadRequestError,
  VendorCheckNotFoundError,
  type KeyCheckLog,
} from "./schema";

export interface CheckCustomerKeyResult {
  keyItem: LicenseKeyListItem;
  checkLog: KeyCheckLog;
  ok: boolean;
  changed: boolean;
  errorMessage: string | null;
  latencyMs: number;
}

export interface CheckPoolKeyResult {
  poolItem: KeyPoolListItem;
  ok: boolean;
  vendorStatus: string | null;
  rawPayload: Record<string, unknown>;
  errorMessage: string | null;
  latencyMs: number;
}

export const keyCheckLogsService = {
  async listLogsByLicenseKeyId(licenseKeyId: string): Promise<KeyCheckLog[]> {
    return getKeyCheckLogRepository().findByLicenseKeyId(licenseKeyId, 30);
  },

  /**
   * Manual 1-click vendor OpenAPI check on a single CIC customer key (`Mốc 5.2`).
   * Enforces:
   * - `BR-5.2.1`: No-Null-Overwrite on `expiredAt`
   * - `BR-5.2.2`: Rejects revoked, self-managed (`!isCicProvided`), or non-`vendor_api` products with 400
   * - `BR-5.2.5`: Manual checks ALWAYS record an audit row in `key_check_logs`
   */
  async checkSingleCustomerKey(
    licenseKeyId: string,
    actorName: string,
  ): Promise<CheckCustomerKeyResult> {
    const keyRepo = getLicenseKeyRepository();
    const key = await keyRepo.findById(licenseKeyId);
    if (!key) {
      throw new VendorCheckNotFoundError("Không tìm thấy bản quyền khách hàng.");
    }

    if (!key.isCicProvided) {
      throw new VendorCheckBadRequestError(
        "Bản quyền nội bộ do khách hàng tự quản lý không hỗ trợ kiểm tra qua OpenAPI hãng.",
      );
    }

    if (key.vendorStatus === "revoked") {
      throw new VendorCheckBadRequestError(
        "Key đã bị thu hồi nên không thể thực hiện kiểm tra trạng thái hãng.",
      );
    }

    const product = key.productId
      ? await getProductRepository().findById(key.productId)
      : null;

    if (!product || product.expiryMode !== "vendor_api") {
      throw new VendorCheckBadRequestError(
        "Sản phẩm này không dùng cơ chế đồng bộ OpenAPI hãng (chỉ áp dụng cho sản phẩm cấu hình OpenAPI hãng).",
      );
    }

    const runtime = await systemSettingsService.getRuntimeVendorApiAdapterConfig();
    if (!runtime.enabled) {
      throw new VendorCheckBadRequestError(
        "Tích hợp OpenAPI hãng hiện đang Tắt trong Kết nối & Cấu hình (Hệ thống đang vận hành theo ngày hạn nội bộ).",
      );
    }

    const adapter = createVendorOpenApiAdapter(runtime.adapterConfig);
    const result = await adapter.querySerialKey(key.keyCode);
    const checkedAt = new Date().toISOString();

    let changed = false;

    if (result.ok && result.vendorStatus) {
      const preservedExpiredAt = result.expiredAt ?? key.expiredAt;
      const nextEffectiveStatus = computeEffectiveVendorStatus(
        result.vendorStatus,
        preservedExpiredAt,
      );
      const nextActivatedAt = result.activatedAt ?? key.activatedAt;

      changed =
        nextEffectiveStatus !== key.vendorStatus ||
        nextActivatedAt !== key.activatedAt ||
        preservedExpiredAt !== key.expiredAt;

      await keyRepo.applyVendorSyncUpdate(key.id, {
        vendorStatus: result.vendorStatus,
        activatedAt: result.activatedAt,
        expiredAt: result.expiredAt,
        lastCheckedAt: checkedAt,
      });
    } else {
      await keyRepo.applyVendorSyncUpdate(key.id, {
        lastCheckedAt: checkedAt,
      });
    }

    const checkLog = await getKeyCheckLogRepository().create({
      licenseKeyId: key.id,
      vendorStatus: result.ok && result.vendorStatus ? result.vendorStatus : "error",
      rawPayload: {
        ...result.rawPayload,
        _latencyMs: result.latencyMs,
        _errorMessage: result.errorMessage,
      },
      checkedBy: actorName,
      checkedAt,
    });

    const refreshedList = await licenseKeysService.listCustomerKeys();
    const keyItem = refreshedList.find((row) => row.key.id === key.id);
    if (!keyItem) {
      throw new VendorCheckNotFoundError("Không thể tải lại thông tin bản quyền sau khi kiểm tra.");
    }

    return {
      keyItem,
      checkLog,
      ok: result.ok,
      changed,
      errorMessage: result.errorMessage,
      latencyMs: result.latencyMs,
    };
  },

  /**
   * Manual vendor OpenAPI check on a single `in_stock` key in `key_pool` (`Mốc 5.2`).
   */
  async checkSinglePoolKey(
    poolId: string,
  ): Promise<CheckPoolKeyResult> {
    const poolRepo = getKeyPoolRepository();
    const item = await poolRepo.findById(poolId);
    if (!item) {
      throw new VendorCheckNotFoundError("Không tìm thấy bản ghi Key trong Kho.");
    }

    if (item.poolStatus !== "in_stock") {
      throw new VendorCheckBadRequestError(
        "Chỉ hỗ trợ kiểm tra hãng cho Key đang ở trạng thái Trong kho (in_stock).",
      );
    }

    const product = await getProductRepository().findById(item.productId);
    if (!product || product.expiryMode !== "vendor_api") {
      throw new VendorCheckBadRequestError(
        "Sản phẩm này không hỗ trợ kiểm tra OpenAPI hãng (chỉ áp dụng cho sản phẩm loại OpenAPI hãng).",
      );
    }

    const runtime = await systemSettingsService.getRuntimeVendorApiAdapterConfig();
    if (!runtime.enabled) {
      throw new VendorCheckBadRequestError(
        "Tích hợp OpenAPI hãng hiện đang Tắt trong Kết nối & Cấu hình.",
      );
    }

    const adapter = createVendorOpenApiAdapter(runtime.adapterConfig);
    const result = await adapter.querySerialKey(item.keyCode);

    if (result.ok && result.vendorStatus) {
      await poolRepo.updateVendorCheckResult(item.id, {
        vendorStatus: result.vendorStatus,
        expiredAt: result.expiredAt,
      });
    }

    const refreshed = await keyPoolService.listKeyPool(undefined, { maskKeys: false });
    const poolItem = refreshed.find((row) => row.item.id === item.id);
    if (!poolItem) {
      throw new VendorCheckNotFoundError("Không thể tải lại thông tin Kho Key sau khi kiểm tra.");
    }

    return {
      poolItem,
      ok: result.ok,
      vendorStatus: result.vendorStatus,
      rawPayload: result.rawPayload,
      errorMessage: result.errorMessage,
      latencyMs: result.latencyMs,
    };
  },
};
