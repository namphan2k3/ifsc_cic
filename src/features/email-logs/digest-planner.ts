import "server-only";
import {
  getAlertRuleRepository,
  getContractRepository,
  getCustomerContactRepository,
  getCustomerRepository,
  getEmailLogRepository,
  getLicenseKeyRepository,
  getProductRepository,
} from "@/lib/repo-factory";
import {
  formatAlertOffsetLabel,
  type AlertRule,
} from "@/features/alert-rules/schema";
import type { EmailTriggerType } from "./schema";

const VIETNAM_TZ = "Asia/Ho_Chi_Minh";
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const CATCH_UP_WINDOW_DAYS = 2; // [offsetDays .. offsetDays + 2] => 3-day window (`BR-5.3.2`)

export function toVietnamYmd(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: VIETNAM_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function isoToVietnamYmd(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return toVietnamYmd(parsed);
}

function ymdToUtcMidnightMs(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

function addDaysToYmd(ymd: string, days: number): string {
  const ms = ymdToUtcMidnightMs(ymd) + days * MS_PER_DAY;
  const dt = new Date(ms);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function formatYmdDdMmYyyy(ymd: string | null): string {
  if (!ymd) return "Vĩnh viễn";
  const [y, m, d] = ymd.split("-");
  if (!y || !m || !d) return ymd;
  return `${d}/${m}/${y}`;
}

export interface MatchedKeyEntry {
  licenseKeyId: string;
  keyCode: string;
  customerId: string;
  companyName: string;
  taxCode: string;
  productName: string;
  saleOwnerName: string | null;
  saleOwnerEmail: string | null;
  pcInfo: string | null;
  expiredAtYmd: string | null;
  targetDate: string;
  alertRule: AlertRule;
  offsetLabel: string;
  triggerType: EmailTriggerType;
}

export interface DigestPreviewItem {
  groupType: "customer" | "sale";
  ruleId: string;
  ruleName: string;
  offsetDays: number;
  offsetLabel: string;
  customerId: string | null;
  recipientLabel: string;
  recipientTo: string;
  recipientCc: string | null;
  keysCount: number;
  keyCodes: string[];
  missingRecipient: boolean;
}

export interface DigestDryRunResult {
  todayVietnam: string;
  activeRulesCount: number;
  matchedKeysCount: number;
  customerEmailsCount: number;
  saleEmailsCount: number;
  items: DigestPreviewItem[];
}

export interface DigestExecutionResult {
  todayVietnam: string;
  syncLogId: string;
  emailsAttempted: number;
  emailsSent: number;
  emailsFailed: number;
  matchedKeysCount: number;
}

export interface BuiltDigestBundle {
  todayVietnam: string;
  activeRulesCount: number;
  matchedKeysCount: number;
  customerBundles: Array<{
    rule: AlertRule;
    customerId: string;
    companyName: string;
    taxCode: string;
    saleOwnerName: string | null;
    saleOwnerEmail: string | null;
    recipientTo: string;
    recipientCc: string | null;
    entries: MatchedKeyEntry[];
  }>;
  saleBundles: Array<{
    saleOwnerEmail: string;
    saleOwnerName: string;
    rule: AlertRule;
    entries: MatchedKeyEntry[];
  }>;
}

/**
 * Computes anti-spam Customer & Sale digest bundles in `Asia/Ho_Chi_Minh`
 * using the 3-day Catch-up Window (`BR-5.3.1`, `BR-5.3.2`, `BR-5.3.3`).
 */
export async function computeDigestBundles(now: Date): Promise<BuiltDigestBundle> {
  const todayVietnam = toVietnamYmd(now);
  const todayMs = ymdToUtcMidnightMs(todayVietnam);

  const [rules, keys, customers, contacts, contracts, products] = await Promise.all([
    getAlertRuleRepository().findAll(),
    getLicenseKeyRepository().findAll({ isCicProvided: true }),
    getCustomerRepository().findAll(),
    getCustomerContactRepository().findAll(),
    getContractRepository().findAll(),
    getProductRepository().findAll(),
  ]);

  const activeRules = rules.filter((r) => r.isActive);
  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const contractMap = new Map(contracts.map((c) => [c.id, c]));
  const productMap = new Map(products.map((p) => [p.id, p]));
  const logRepo = getEmailLogRepository();

  const eligibleKeys = keys.filter(
    (k) => k.isCicProvided && k.vendorStatus !== "revoked",
  );

  const matchedEntries: MatchedKeyEntry[] = [];

  for (const rule of activeRules) {
    const offsetLabel = formatAlertOffsetLabel(rule.ruleType, rule.offsetDays);

    for (const key of eligibleKeys) {
      let targetDate: string | null = null;
      let diffDays: number | null = null;

      if (rule.ruleType === "before_or_after_expiry") {
        if (!key.expiredAt) continue;
        const expYmd = isoToVietnamYmd(key.expiredAt);
        if (!expYmd) continue;
        targetDate = expYmd;
        diffDays = Math.round((todayMs - ymdToUtcMidnightMs(expYmd)) / MS_PER_DAY);
      } else {
        if (key.expiredAt !== null) continue;
        const baseYmd = isoToVietnamYmd(key.activatedAt ?? key.issuedAt ?? key.createdAt);
        if (!baseYmd) continue;
        targetDate = addDaysToYmd(baseYmd, rule.offsetDays);
        diffDays = Math.round((todayMs - ymdToUtcMidnightMs(baseYmd)) / MS_PER_DAY);
      }

      if (
        diffDays === null ||
        diffDays < rule.offsetDays ||
        diffDays > rule.offsetDays + CATCH_UP_WINDOW_DAYS
      ) {
        continue;
      }

      const alreadyDispatched = await logRepo.hasDispatch({
        licenseKeyId: key.id,
        alertRuleId: rule.id,
        targetDate,
      });
      if (alreadyDispatched) continue;

      const customer = customerMap.get(key.customerId);
      if (!customer) continue;
      const contract = key.contractId ? contractMap.get(key.contractId) : undefined;
      const product = key.productId ? productMap.get(key.productId) : undefined;

      const saleOwnerEmail =
        key.saleOwnerEmail?.trim() ||
        contract?.saleOwnerEmail?.trim() ||
        customer.saleOwnerEmail?.trim() ||
        null;
      const saleOwnerName =
        contract?.saleOwnerName ?? customer.saleOwnerName ?? saleOwnerEmail ?? null;
      const pcParts = [key.pcName, key.endUserName].filter(Boolean);

      matchedEntries.push({
        licenseKeyId: key.id,
        keyCode: key.keyCode,
        customerId: customer.id,
        companyName: customer.companyName,
        taxCode: customer.taxCode,
        productName: product?.name ?? key.customProductName ?? "Phần mềm bản quyền",
        saleOwnerName,
        saleOwnerEmail,
        pcInfo: pcParts.length > 0 ? pcParts.join(" · ") : null,
        expiredAtYmd: isoToVietnamYmd(key.expiredAt),
        targetDate,
        alertRule: rule,
        offsetLabel,
        triggerType:
          rule.ruleType === "after_activation" ? "care_milestone" : "expiry_digest",
      });
    }
  }

  // Group 1: Customer Digest (1 email per (customer, rule))
  const customerGroupMap = new Map<string, MatchedKeyEntry[]>();
  for (const entry of matchedEntries) {
    if (!entry.alertRule.notifyCustomer) continue;
    const key = `${entry.customerId}::${entry.alertRule.id}`;
    const list = customerGroupMap.get(key) ?? [];
    list.push(entry);
    customerGroupMap.set(key, list);
  }

  const customerBundles: BuiltDigestBundle["customerBundles"] = [];
  for (const entries of Array.from(customerGroupMap.values())) {
    const first = entries[0];
    if (!first) continue;
    const customer = customerMap.get(first.customerId);
    const activeContacts = contacts
      .filter((c) => c.customerId === first.customerId && c.isActive && c.canLogin)
      .map((c) => c.email.trim().toLowerCase())
      .filter(Boolean);
    const uniqueTo = Array.from(new Set(activeContacts));
    const recipientTo =
      uniqueTo.length > 0
        ? uniqueTo.join(", ")
        : (customer?.email?.trim().toLowerCase() ?? "");

    customerBundles.push({
      rule: first.alertRule,
      customerId: first.customerId,
      companyName: first.companyName,
      taxCode: first.taxCode,
      saleOwnerName: first.saleOwnerName,
      saleOwnerEmail: first.saleOwnerEmail,
      recipientTo,
      recipientCc: first.alertRule.ccEmails,
      entries,
    });
  }

  // Group 2: Sale Digest (1 email per (saleOwnerEmail, rule))
  const saleGroupMap = new Map<string, MatchedKeyEntry[]>();
  for (const entry of matchedEntries) {
    if (!entry.alertRule.notifySaleOwner || !entry.saleOwnerEmail) continue;
    const key = `${entry.saleOwnerEmail.toLowerCase()}::${entry.alertRule.id}`;
    const list = saleGroupMap.get(key) ?? [];
    list.push(entry);
    saleGroupMap.set(key, list);
  }

  const saleBundles: BuiltDigestBundle["saleBundles"] = [];
  for (const entries of Array.from(saleGroupMap.values())) {
    const first = entries[0];
    if (!first || !first.saleOwnerEmail) continue;
    saleBundles.push({
      saleOwnerEmail: first.saleOwnerEmail,
      saleOwnerName: first.saleOwnerName ?? first.saleOwnerEmail,
      rule: first.alertRule,
      entries,
    });
  }

  return {
    todayVietnam,
    activeRulesCount: activeRules.length,
    matchedKeysCount: matchedEntries.length,
    customerBundles,
    saleBundles,
  };
}
