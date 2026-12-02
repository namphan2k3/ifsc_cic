import "server-only";
import {
  getCustomerRepository,
  getLicenseKeyRepository,
  getProductRepository,
} from "@/lib/repo-factory";
import { generateOpaqueToken, sha256Hex } from "@/lib/auth/password";
import { normalizeMacAddress } from "@/lib/csv-utils";
import {
  BatchCheckinLinkInputSchema,
  CheckinTokenGoneError,
  SelfCheckinSubmitInputSchema,
  type GeneratedCheckinLinkItem,
  type PublicCheckinContext,
} from "./schema";

const CHECKIN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days (`BR-4.3.1`)

function buildCheckinUrl(origin: string, rawToken: string): string {
  return `${origin.replace(/\/+$/, "")}/checkin/${encodeURIComponent(rawToken)}`;
}

export const selfCheckinService = {
  async generateSingleLink(
    keyId: string,
    customerId: string,
    origin: string,
    actorName: string,
  ): Promise<GeneratedCheckinLinkItem> {
    const rawToken = generateOpaqueToken(32);
    const tokenHash = sha256Hex(rawToken);
    const expiresAtIso = new Date(Date.now() + CHECKIN_TTL_MS).toISOString();

    const repo = getLicenseKeyRepository();
    const { key, replacedExisting } = await repo.setCheckinTokenHash(
      keyId,
      customerId,
      tokenHash,
      expiresAtIso,
      actorName,
    );

    const product = key.productId
      ? await getProductRepository().findById(key.productId)
      : null;

    return {
      keyId: key.id,
      keyCode: key.keyCode,
      productName: product?.name ?? key.customProductName ?? "Phần mềm CIC",
      expiredAt: key.expiredAt,
      checkinUrl: buildCheckinUrl(origin, rawToken),
      checkinExpiresAt: expiresAtIso,
      replacedExistingLink: replacedExisting,
    };
  },

  async generateBatchLinks(
    rawInput: unknown,
    customerId: string,
    origin: string,
    actorName: string,
  ): Promise<{ items: GeneratedCheckinLinkItem[]; replacedCount: number }> {
    const parsed = BatchCheckinLinkInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Danh sách bản quyền không hợp lệ.",
      );
    }

    const uniqueIds = Array.from(new Set(parsed.data.keyIds));
    const repo = getLicenseKeyRepository();
    const products = await getProductRepository().findAll();
    const productMap = new Map(products.map((p) => [p.id, p]));

    // Pre-validate ownership & active status for every selected key BEFORE generating
    for (const id of uniqueIds) {
      const found = await repo.findById(id);
      if (
        !found ||
        found.customerId !== customerId ||
        !found.isCicProvided ||
        found.vendorStatus === "revoked"
      ) {
        throw new Error(
          "Danh sách chọn có bản quyền không thuộc đơn vị hoặc đã bị thu hồi.",
        );
      }
    }

    const expiresAtIso = new Date(Date.now() + CHECKIN_TTL_MS).toISOString();
    const items: GeneratedCheckinLinkItem[] = [];
    let replacedCount = 0;

    for (const id of uniqueIds) {
      // Strictly 1 unique token per 1 key (`docs/09` CAUTION)
      const rawToken = generateOpaqueToken(32);
      const tokenHash = sha256Hex(rawToken);
      const { key, replacedExisting } = await repo.setCheckinTokenHash(
        id,
        customerId,
        tokenHash,
        expiresAtIso,
        actorName,
      );
      if (replacedExisting) replacedCount += 1;

      const product = key.productId ? productMap.get(key.productId) : undefined;
      items.push({
        keyId: key.id,
        keyCode: key.keyCode,
        productName: product?.name ?? key.customProductName ?? "Phần mềm CIC",
        expiredAt: key.expiredAt,
        checkinUrl: buildCheckinUrl(origin, rawToken),
        checkinExpiresAt: expiresAtIso,
        replacedExistingLink: replacedExisting,
      });
    }

    return { items, replacedCount };
  },

  async revokeLink(
    keyId: string,
    customerId: string,
    actorName: string,
  ): Promise<{ keyId: string; revoked: true }> {
    const updated = await getLicenseKeyRepository().clearCheckinTokenHash(
      keyId,
      customerId,
      actorName,
    );
    return { keyId: updated.id, revoked: true };
  },

  /**
   * Public read-only context for `/checkin/[token]` (`BR-4.3.2` — ZERO LEAK).
   * Returns `null` for missing/expired/used/revoked tokens without leaking any details.
   */
  async getPublicContext(rawToken: string): Promise<PublicCheckinContext | null> {
    const clean = rawToken.trim();
    if (clean.length < 16 || clean.length > 200) return null;

    const tokenHash = sha256Hex(clean);
    const nowIso = new Date().toISOString();
    const key = await getLicenseKeyRepository().findActiveByCheckinTokenHash(
      tokenHash,
      nowIso,
    );
    if (!key || !key.checkinExpiresAt) return null;

    const [customer, product] = await Promise.all([
      getCustomerRepository().findById(key.customerId),
      key.productId ? getProductRepository().findById(key.productId) : Promise.resolve(null),
    ]);
    if (!customer) return null;

    return {
      companyName: customer.companyName,
      productName: product?.name ?? key.customProductName ?? "Phần mềm CIC",
      version: key.version ?? product?.version ?? null,
      keyCode: key.keyCode,
      expiredAt: key.expiredAt,
      installerUrl: product?.installerUrl ?? null,
      guideUrl: product?.guideUrl ?? null,
      deactivationNote: product?.deactivationNote ?? null,
      checkinExpiresAt: key.checkinExpiresAt,
    };
  },

  /**
   * Atomic One-Time Burn (`BR-4.3.3` & `Section 7 #3`):
   * Overwrites all 8 allocation fields (`customerNote = null`, empties = `null`)
   * and burns `checkinTokenHash = null` in one atomic operation.
   */
  async submitPublicCheckin(
    rawToken: string,
    rawInput: unknown,
  ): Promise<{ completedAt: string; pcName: string; endUserName: string }> {
    const clean = rawToken.trim();
    if (clean.length < 16 || clean.length > 200) {
      throw new CheckinTokenGoneError();
    }

    const parsed = SelfCheckinSubmitInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Thông tin khai báo máy không hợp lệ.",
      );
    }

    const tokenHash = sha256Hex(clean);
    const nowIso = new Date().toISOString();
    const consumed = await getLicenseKeyRepository().consumeCheckinTokenAndUpdate(
      tokenHash,
      nowIso,
      {
        pcName: parsed.data.pcName,
        macAddress: normalizeMacAddress(parsed.data.macAddress),
        endUserName: parsed.data.endUserName,
        endUserEmail: parsed.data.endUserEmail,
        endUserPhone: parsed.data.endUserPhone,
        department: parsed.data.department,
      },
    );

    if (!consumed) {
      throw new CheckinTokenGoneError();
    }

    return {
      completedAt: nowIso,
      pcName: consumed.pcName ?? parsed.data.pcName,
      endUserName: consumed.endUserName ?? parsed.data.endUserName,
    };
  },
};
