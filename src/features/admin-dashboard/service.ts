import "server-only";
import { siteConfig } from "@/config/site";
import type { AdminSessionPayload } from "@/lib/auth/admin-session";
import {
  isCustomerVisibleInScope,
  resolveAdminPermissionProfile,
  type DataScope,
} from "@/lib/auth/rbac-capabilities";
import {
  computeEffectiveVendorStatus,
  daysUntilExpiry,
} from "@/lib/license-status";
import {
  getAdminUserRepository,
  getCustomerContactRepository,
  getCustomerRepository,
  getEmailLogRepository,
  getIntegrationSyncLogRepository,
  getKeyPoolRepository,
  getLicenseKeyRepository,
  getProductRepository,
  getSupportRequestRepository,
} from "@/lib/repo-factory";
import { systemSettingsService } from "@/features/system-settings/service";
import type {
  AdminDashboardData,
  DashboardExpiringKeyRow,
  DashboardMonthlyPoint,
  DashboardOpenTicketRow,
  DashboardProductSlice,
} from "./schema";

const VIETNAM_TZ = "Asia/Ho_Chi_Minh";
const PAST_MONTHS_WINDOW = 12;
const FORECAST_MONTHS_WINDOW = 3;
const MAX_PRODUCT_SLICES = 6;
const MAX_EXPIRING_ROWS = 10;
const MAX_OPEN_TICKETS = 5;

function toVietnamYearMonth(date: Date): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: VIETNAM_TZ,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);

  const year = Number(parts.find((p) => p.type === "year")?.value ?? date.getUTCFullYear());
  const month = Number(
    parts.find((p) => p.type === "month")?.value ?? date.getUTCMonth() + 1,
  );
  return { year, month };
}

function isoToVietnamMonthKey(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  const { year, month } = toVietnamYearMonth(parsed);
  return `${year}-${String(month).padStart(2, "0")}`;
}

function buildMonthBuckets(now: Date): DashboardMonthlyPoint[] {
  const { year: curYear, month: curMonth } = toVietnamYearMonth(now);
  const buckets: DashboardMonthlyPoint[] = [];

  for (let offset = -(PAST_MONTHS_WINDOW - 1); offset <= FORECAST_MONTHS_WINDOW; offset += 1) {
    const d = new Date(Date.UTC(curYear, curMonth - 1 + offset, 15));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const monthKey = `${y}-${String(m).padStart(2, "0")}`;
    const label = `${String(m).padStart(2, "0")}/${String(y).slice(-2)}`;
    buckets.push({
      monthKey,
      label,
      isForecast: offset > 0,
      issuedCount: 0,
      expiringCount: 0,
      supportCount: 0,
    });
  }

  return buckets;
}

function describeDataScope(scope: DataScope): string {
  if (scope === "all") return "Toàn công ty CIC";
  if (scope === "unit") return "Phạm vi đơn vị phụ trách";
  return "Khách hàng phụ trách của tôi";
}

export const adminDashboardService = {
  async getDashboardOverview(
    session: AdminSessionPayload,
    now: Date = new Date(),
  ): Promise<AdminDashboardData> {
    const profile = resolveAdminPermissionProfile(session.role);
    const [
      adminUser,
      customers,
      contacts,
      allKeys,
      products,
      poolItems,
      allTickets,
      syncLogs,
      vendorConfig,
      failedEmails,
    ] = await Promise.all([
      getAdminUserRepository().findById(session.sub),
      getCustomerRepository().findAll(),
      getCustomerContactRepository().findAll(),
      getLicenseKeyRepository().findAll(),
      getProductRepository().findAll(),
      getKeyPoolRepository().findAll(),
      getSupportRequestRepository().findAll(),
      getIntegrationSyncLogRepository().findAll("vendor_multi_sync", 1),
      systemSettingsService.getPublicVendorApiConfig(),
      getEmailLogRepository().findAll({ status: "failed" }, 200),
    ]);

    const actor = {
      email: adminUser?.email ?? null,
      unitCode: adminUser?.unitCode ?? null,
    };

    const visibleCustomers = customers.filter((customer) =>
      isCustomerVisibleInScope(profile, actor, customer),
    );
    const visibleCustomerMap = new Map(visibleCustomers.map((c) => [c.id, c]));
    const productMap = new Map(products.map((p) => [p.id, p]));

    const visibleKeys = allKeys.filter((k) => visibleCustomerMap.has(k.customerId));
    const cicKeys = visibleKeys.filter((k) => k.isCicProvided);
    const selfManagedKeys = visibleKeys.filter((k) => !k.isCicProvided);

    const visibleContacts = contacts.filter((c) => visibleCustomerMap.has(c.customerId));
    const enabledContacts = visibleContacts.filter((c) => c.canLogin && c.isActive);
    const customersWithPortalSet = new Set(enabledContacts.map((c) => c.customerId));

    const visibleTickets = allTickets.filter((t) => visibleCustomerMap.has(t.customerId));

    // Lifecycle counts & KPIs (100% aligned with BD-16 via computeEffectiveVendorStatus)
    let awaitingVendorActivation = 0;
    let valid = 0;
    let expiringSoon = 0;
    let expired = 0;
    let revoked = 0;
    let activeCicKeysCount = 0;
    let assignedCicKeysCount = 0;
    let vendorApiKeysCount = 0;
    let lastVendorCheckMs: number | null = null;
    let lastVendorCheckAt: string | null = null;

    const productCounts = new Map<
      string,
      { productId: string; productName: string; productCode: string; count: number }
    >();
    const expiringCandidates: DashboardExpiringKeyRow[] = [];

    const monthlySeries = buildMonthBuckets(now);
    const monthBucketMap = new Map(monthlySeries.map((b) => [b.monthKey, b]));

    for (const key of cicKeys) {
      const effectiveStatus = computeEffectiveVendorStatus(
        key.vendorStatus,
        key.expiredAt,
        now,
      );
      const product = key.productId ? productMap.get(key.productId) : undefined;
      const customer = visibleCustomerMap.get(key.customerId);

      if (effectiveStatus === "initialized") awaitingVendorActivation += 1;
      else if (effectiveStatus === "activated") valid += 1;
      else if (effectiveStatus === "expiring_soon") expiringSoon += 1;
      else if (effectiveStatus === "expired") expired += 1;
      else if (effectiveStatus === "revoked") revoked += 1;

      if (effectiveStatus !== "revoked") {
        activeCicKeysCount += 1;
        if (key.usageStatus === "in_use" || Boolean(key.pcName)) {
          assignedCicKeysCount += 1;
        }
        const prodId = product?.id ?? "unknown";
        const existing = productCounts.get(prodId) ?? {
          productId: prodId,
          productName: product?.name ?? key.customProductName ?? "Sản phẩm khác",
          productCode: product?.code ?? "OTHER",
          count: 0,
        };
        existing.count += 1;
        productCounts.set(prodId, existing);
      }

      if (product?.expiryMode === "vendor_api" && effectiveStatus !== "revoked") {
        vendorApiKeysCount += 1;
      }

      if (key.lastCheckedAt) {
        const ms = new Date(key.lastCheckedAt).getTime();
        if (!Number.isNaN(ms) && (lastVendorCheckMs === null || ms > lastVendorCheckMs)) {
          lastVendorCheckMs = ms;
          lastVendorCheckAt = key.lastCheckedAt;
        }
      }

      // Monthly issued trend
      const issuedKey = isoToVietnamMonthKey(key.issuedAt ?? key.createdAt);
      if (issuedKey) {
        const bucket = monthBucketMap.get(issuedKey);
        if (bucket && !bucket.isForecast) {
          bucket.issuedCount += 1;
        }
      }

      // Monthly renewal wave (includes +3 forecast months ahead)
      if (effectiveStatus !== "revoked" && key.expiredAt) {
        const expKey = isoToVietnamMonthKey(key.expiredAt);
        if (expKey) {
          const bucket = monthBucketMap.get(expKey);
          if (bucket) {
            bucket.expiringCount += 1;
          }
        }
      }

      // Top urgent keys (expiring_soon or expired)
      if (
        (effectiveStatus === "expiring_soon" || effectiveStatus === "expired") &&
        key.expiredAt
      ) {
        const days = daysUntilExpiry(key.expiredAt, now);
        if (days !== null) {
          expiringCandidates.push({
            id: key.id,
            keyCode: key.keyCode,
            customerId: key.customerId,
            companyName: customer?.companyName ?? "Khách hàng không xác định",
            shortName: customer?.shortName ?? null,
            productName: product?.name ?? key.customProductName ?? "—",
            saleOwnerName: customer?.saleOwnerName ?? null,
            expiredAt: key.expiredAt,
            daysRemaining: days,
            effectiveStatus,
          });
        }
      }
    }

    // Monthly support requests trend & open ticket list
    let openTicketsNewCount = 0;
    let openTicketsProcessingCount = 0;
    const keyMap = new Map(cicKeys.map((k) => [k.id, k]));
    const openTicketRows: DashboardOpenTicketRow[] = [];

    for (const ticket of visibleTickets) {
      const createdMonth = isoToVietnamMonthKey(ticket.createdAt);
      if (createdMonth) {
        const bucket = monthBucketMap.get(createdMonth);
        if (bucket && !bucket.isForecast) {
          bucket.supportCount += 1;
        }
      }

      if (ticket.status === "open") openTicketsNewCount += 1;
      if (ticket.status === "processing") openTicketsProcessingCount += 1;

      if (ticket.status === "open" || ticket.status === "processing") {
        const customer = visibleCustomerMap.get(ticket.customerId);
        const linkedKey = ticket.licenseKeyId ? keyMap.get(ticket.licenseKeyId) : undefined;
        openTicketRows.push({
          id: ticket.id,
          ticketCode: ticket.ticketCode,
          companyName: customer?.companyName ?? "Đơn vị không xác định",
          shortName: customer?.shortName ?? null,
          requestType: ticket.requestType,
          status: ticket.status,
          subject: ticket.subject,
          keyCode: linkedKey?.keyCode ?? null,
          createdAt: ticket.createdAt,
        });
      }
    }

    // Sort Top 10 expiring keys: expiring_soon soonest first (0..30), then recently expired (-1..-n)
    expiringCandidates.sort((a, b) => {
      const aUrgency = a.daysRemaining >= 0 ? 0 : 1;
      const bUrgency = b.daysRemaining >= 0 ? 0 : 1;
      if (aUrgency !== bUrgency) return aUrgency - bUrgency;
      if (aUrgency === 0) return a.daysRemaining - b.daysRemaining;
      return b.daysRemaining - a.daysRemaining;
    });

    openTicketRows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    // Product distribution Donut (Top 6 + "Khác" if > 6)
    const sortedProducts = Array.from(productCounts.values()).sort(
      (a, b) => b.count - a.count || a.productName.localeCompare(b.productName),
    );

    const productDistribution: DashboardProductSlice[] = [];
    const totalForDonut = activeCicKeysCount;

    if (sortedProducts.length <= MAX_PRODUCT_SLICES) {
      for (const item of sortedProducts) {
        productDistribution.push({
          ...item,
          percentage:
            totalForDonut > 0 ? Math.round((item.count / totalForDonut) * 100) : 0,
        });
      }
    } else {
      const top = sortedProducts.slice(0, MAX_PRODUCT_SLICES);
      const rest = sortedProducts.slice(MAX_PRODUCT_SLICES);
      const restCount = rest.reduce((acc, item) => acc + item.count, 0);
      for (const item of top) {
        productDistribution.push({
          ...item,
          percentage:
            totalForDonut > 0 ? Math.round((item.count / totalForDonut) * 100) : 0,
        });
      }
      productDistribution.push({
        productId: "other",
        productName: "Sản phẩm khác",
        productCode: "OTHER",
        count: restCount,
        percentage:
          totalForDonut > 0 ? Math.round((restCount / totalForDonut) * 100) : 0,
      });
    }

    const latestSyncFinishedAt = syncLogs[0]?.finishedAt ?? syncLogs[0]?.startedAt ?? null;
    if (latestSyncFinishedAt) {
      const syncMs = new Date(latestSyncFinishedAt).getTime();
      if (!Number.isNaN(syncMs) && (lastVendorCheckMs === null || syncMs > lastVendorCheckMs)) {
        lastVendorCheckMs = syncMs;
        lastVendorCheckAt = latestSyncFinishedAt;
      }
    }

    const inStockPoolCount = poolItems.filter((p) => p.poolStatus === "in_stock").length;
    const canNavigateKeyPool =
      session.role === "super_admin" || session.role === "license_operator";

    return {
      generatedAt: now.toISOString(),
      dataScope: profile.dataScope,
      dataScopeLabel: describeDataScope(profile.dataScope),
      kpis: {
        activeCicKeysCount,
        assignedCicKeysCount,
        assignedCicKeysPct:
          activeCicKeysCount > 0
            ? Math.round((assignedCicKeysCount / activeCicKeysCount) * 100)
            : 0,
        expiringSoonCount: expiringSoon,
        expiredCount: expired,
        inStockPoolCount,
        totalPoolCount: poolItems.length,
        canNavigateKeyPool,
        openSupportCount: openTicketsNewCount + openTicketsProcessingCount,
        openTicketsNewCount,
        openTicketsProcessingCount,
        activeCustomersCount: visibleCustomers.length,
        enabledPortalAccountsCount: enabledContacts.length,
        customersWithPortalCount: customersWithPortalSet.size,
      },
      lifecycle: {
        awaitingVendorActivation,
        valid,
        expiringSoon,
        expired,
        revoked,
        customerSelfManaged: selfManagedKeys.length,
      },
      monthlySeries,
      productDistribution,
      productDistributionTotal: totalForDonut,
      expiringKeys: expiringCandidates.slice(0, MAX_EXPIRING_ROWS),
      openTickets: openTicketRows.slice(0, MAX_OPEN_TICKETS),
      automation: {
        vendorApiEnabled: vendorConfig.enabled,
        lastVendorCheckAt,
        vendorApiKeysCount,
        alertMilestonesDays: [...siteConfig.defaults.expiryAlertMilestonesDays],
        expiringSoonThresholdDays: siteConfig.defaults.expiringSoonThresholdDays,
        failedEmailsCount: failedEmails.filter((e) => e.triggerType !== "portal_auth")
          .length,
      },
    };
  },
};
