import { z } from "zod";
import { LicenseVendorStatusEnum } from "@/features/license-keys/schema";
import {
  SupportRequestStatusEnum,
  SupportRequestTypeEnum,
} from "@/features/support-requests/schema";
import type { DataScope } from "@/lib/auth/rbac-capabilities";

export const DashboardKpisSchema = z.object({
  activeCicKeysCount: z.number().int().nonnegative(),
  assignedCicKeysCount: z.number().int().nonnegative(),
  assignedCicKeysPct: z.number().int().min(0).max(100),
  expiringSoonCount: z.number().int().nonnegative(),
  expiredCount: z.number().int().nonnegative(),
  inStockPoolCount: z.number().int().nonnegative(),
  totalPoolCount: z.number().int().nonnegative(),
  canNavigateKeyPool: z.boolean(),
  openSupportCount: z.number().int().nonnegative(),
  openTicketsNewCount: z.number().int().nonnegative(),
  openTicketsProcessingCount: z.number().int().nonnegative(),
  activeCustomersCount: z.number().int().nonnegative(),
  enabledPortalAccountsCount: z.number().int().nonnegative(),
  customersWithPortalCount: z.number().int().nonnegative(),
});

export const DashboardLifecycleCountsSchema = z.object({
  awaitingVendorActivation: z.number().int().nonnegative(),
  valid: z.number().int().nonnegative(),
  expiringSoon: z.number().int().nonnegative(),
  expired: z.number().int().nonnegative(),
  revoked: z.number().int().nonnegative(),
  customerSelfManaged: z.number().int().nonnegative(),
});

export const DashboardMonthlyPointSchema = z.object({
  monthKey: z.string(),
  label: z.string(),
  isForecast: z.boolean(),
  issuedCount: z.number().int().nonnegative(),
  expiringCount: z.number().int().nonnegative(),
  supportCount: z.number().int().nonnegative(),
});

export const DashboardProductSliceSchema = z.object({
  productId: z.string(),
  productName: z.string(),
  productCode: z.string(),
  count: z.number().int().nonnegative(),
  percentage: z.number().min(0).max(100),
});

export const DashboardExpiringKeyRowSchema = z.object({
  id: z.string(),
  keyCode: z.string(),
  customerId: z.string(),
  companyName: z.string(),
  shortName: z.string().nullable(),
  productName: z.string(),
  saleOwnerName: z.string().nullable(),
  expiredAt: z.string().nullable(),
  daysRemaining: z.number().int(),
  effectiveStatus: LicenseVendorStatusEnum,
});

export const DashboardOpenTicketRowSchema = z.object({
  id: z.string(),
  ticketCode: z.string(),
  companyName: z.string(),
  shortName: z.string().nullable(),
  requestType: SupportRequestTypeEnum,
  status: SupportRequestStatusEnum,
  subject: z.string(),
  keyCode: z.string().nullable(),
  createdAt: z.string(),
});

export const DashboardAutomationSummarySchema = z.object({
  vendorApiEnabled: z.boolean(),
  lastVendorCheckAt: z.string().nullable(),
  vendorApiKeysCount: z.number().int().nonnegative(),
  alertMilestonesDays: z.array(z.number().int()),
  expiringSoonThresholdDays: z.number().int().positive(),
  failedEmailsCount: z.number().int().nonnegative(),
});

export const AdminDashboardDataSchema = z.object({
  generatedAt: z.string(),
  dataScope: z.enum(["all", "unit", "own"]),
  dataScopeLabel: z.string(),
  kpis: DashboardKpisSchema,
  lifecycle: DashboardLifecycleCountsSchema,
  monthlySeries: z.array(DashboardMonthlyPointSchema),
  productDistribution: z.array(DashboardProductSliceSchema),
  productDistributionTotal: z.number().int().nonnegative(),
  expiringKeys: z.array(DashboardExpiringKeyRowSchema),
  openTickets: z.array(DashboardOpenTicketRowSchema),
  automation: DashboardAutomationSummarySchema,
});

export type DashboardKpis = z.infer<typeof DashboardKpisSchema>;
export type DashboardLifecycleCounts = z.infer<typeof DashboardLifecycleCountsSchema>;
export type DashboardMonthlyPoint = z.infer<typeof DashboardMonthlyPointSchema>;
export type DashboardProductSlice = z.infer<typeof DashboardProductSliceSchema>;
export type DashboardExpiringKeyRow = z.infer<typeof DashboardExpiringKeyRowSchema>;
export type DashboardOpenTicketRow = z.infer<typeof DashboardOpenTicketRowSchema>;
export type DashboardAutomationSummary = z.infer<typeof DashboardAutomationSummarySchema>;
export type AdminDashboardData = z.infer<typeof AdminDashboardDataSchema> & {
  dataScope: DataScope;
};
