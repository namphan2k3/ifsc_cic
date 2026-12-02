import { describe, expect, it } from "vitest";
import productsData from "@/mocks/data/products.json";
import customersData from "@/mocks/data/customers.json";
import contactsData from "@/mocks/data/customer-contacts.json";
import contractsData from "@/mocks/data/contracts.json";
import keyPoolData from "@/mocks/data/key-pool.json";
import licenseKeysData from "@/mocks/data/license-keys.json";
import handoverDocsData from "@/mocks/data/handover-documents.json";
import supportRequestsData from "@/mocks/data/support-requests.json";
import adminUsersData from "@/mocks/data/admin-users.json";
import keyCheckLogsData from "@/mocks/data/key-check-logs.json";
import emailTemplatesData from "@/mocks/data/email-templates.json";
import alertRulesData from "@/mocks/data/alert-rules.json";
import emailLogsData from "@/mocks/data/email-logs.json";
import integrationSyncLogsData from "@/mocks/data/integration-sync-logs.json";
import auditLogsData from "@/mocks/data/audit-logs.json";

/**
 * Automated Referential Integrity Guardrail (`BD-15` in `docs/10-dac-ta-nghiep-vu-tung-man-hinh.md`):
 * Guarantees all mock JSON datasets remain 100% relationally linked so client demos
 * behave identically to the real PostgreSQL schema with zero orphaned IDs or count mismatches.
 */
describe("Mock Data Cross-Entity Referential Integrity (BD-15)", () => {
  const productIds = new Set(productsData.map((p) => p.id));
  const customerIds = new Set(customersData.map((c) => c.id));
  const contractMap = new Map(contractsData.map((c) => [c.id, c]));
  const contractItemMap = new Map(
    contractsData.flatMap((c) => c.items.map((it) => [it.id, { contract: c, item: it }])),
  );
  const licenseKeyMap = new Map(licenseKeysData.map((k) => [k.id, k]));
  const docMap = new Map(handoverDocsData.map((d) => [d.id, d]));

  it("ensures every customer_contact points to an existing customer", () => {
    for (const contact of contactsData) {
      expect(customerIds.has(contact.customerId)).toBe(true);
    }
  });

  it("ensures every contract & contract_item links to valid customer/product and matches actual issued license_keys count 1-to-1", () => {
    for (const contract of contractsData) {
      expect(customerIds.has(contract.customerId)).toBe(true);
      for (const item of contract.items) {
        if (item.productId) {
          expect(productIds.has(item.productId)).toBe(true);
        }
        const actualActiveKeys = licenseKeysData.filter(
          (k) =>
            k.contractId === contract.id &&
            k.contractItemId === item.id &&
            k.vendorStatus !== "revoked",
        ).length;
        expect(item.issuedCount).toBe(actualActiveKeys);
      }
    }
  });

  it("ensures every key_pool row links to a valid product and any allocated key matches license_keys 1-to-1", () => {
    for (const row of keyPoolData) {
      expect(productIds.has(row.productId)).toBe(true);
      if (row.poolStatus === "allocated") {
        expect(row.allocatedLicenseKeyId).not.toBeNull();
        const linked = row.allocatedLicenseKeyId
          ? licenseKeyMap.get(row.allocatedLicenseKeyId)
          : undefined;
        expect(linked).toBeDefined();
        expect(linked?.keyCode).toBe(row.keyCode);
        expect(linked?.productId).toBe(row.productId);
      }
    }
  });

  it("ensures every license_key links to valid customer, product, contract, and matching contract_item", () => {
    for (const key of licenseKeysData) {
      expect(customerIds.has(key.customerId)).toBe(true);
      if (key.productId) {
        expect(productIds.has(key.productId)).toBe(true);
      }
      if (key.contractId) {
        const contract = contractMap.get(key.contractId);
        expect(contract).toBeDefined();
        expect(contract?.customerId).toBe(key.customerId);
      }
      if (key.contractItemId) {
        const ref = contractItemMap.get(key.contractItemId);
        expect(ref).toBeDefined();
        expect(ref?.contract.id).toBe(key.contractId);
        expect(ref?.item.productId).toBe(key.productId);
      }
    }
  });

  it("ensures every handover_document links to valid customer, contract, keys, and replacement doc", () => {
    for (const doc of handoverDocsData) {
      expect(customerIds.has(doc.customerId)).toBe(true);
      if (doc.contractId) {
        const contract = contractMap.get(doc.contractId);
        expect(contract).toBeDefined();
        expect(contract?.customerId).toBe(doc.customerId);
      }
      for (const kid of doc.licenseKeyIds) {
        const key = licenseKeyMap.get(kid);
        expect(key).toBeDefined();
        expect(key?.customerId).toBe(doc.customerId);
      }
      if (doc.replacesDocId) {
        const oldDoc = docMap.get(doc.replacesDocId);
        expect(oldDoc).toBeDefined();
        expect(oldDoc?.customerId).toBe(doc.customerId);
        expect(oldDoc?.docStatus).toBe("revoked");
      }
    }
  });

  it("ensures internal self-managed keys and support_requests satisfy full referential integrity (Mốc 4.4)", () => {
    const contactMap = new Map(contactsData.map((c) => [c.id, c]));

    const internalKeys = licenseKeysData.filter((k) => !k.isCicProvided);
    expect(internalKeys.length).toBeGreaterThanOrEqual(2);
    for (const key of internalKeys) {
      expect(customerIds.has(key.customerId)).toBe(true);
      expect(key.productId).toBeNull();
      expect(key.contractId).toBeNull();
      expect(key.customProductName && key.customProductName.trim().length > 0).toBe(true);
    }

    const ticketCodes = new Set<string>();
    const activeKeyTypePairs = new Set<string>();
    for (const ticket of supportRequestsData) {
      expect(ticketCodes.has(ticket.ticketCode)).toBe(false);
      ticketCodes.add(ticket.ticketCode);
      expect(customerIds.has(ticket.customerId)).toBe(true);
      if (ticket.contactId) {
        const contact = contactMap.get(ticket.contactId);
        expect(contact).toBeDefined();
        expect(contact?.customerId).toBe(ticket.customerId);
      }
      if (ticket.licenseKeyId) {
        const key = licenseKeyMap.get(ticket.licenseKeyId);
        expect(key).toBeDefined();
        expect(key?.customerId).toBe(ticket.customerId);
        expect(key?.isCicProvided).toBe(true);
        if (ticket.status === "open" || ticket.status === "processing") {
          const pair = `${ticket.licenseKeyId}:${ticket.requestType}`;
          expect(activeKeyTypePairs.has(pair)).toBe(false);
          activeKeyTypePairs.add(pair);
        }
      }
    }
  });

  it("ensures all 6 Phase 5 mock datasets satisfy full cross-entity referential integrity (BD-15)", () => {
    const adminIds = new Set(adminUsersData.map((u) => u.id));
    const contactIds = new Set(contactsData.map((c) => c.id));
    const templateIds = new Set(emailTemplatesData.map((t) => t.id));
    const alertRuleIds = new Set(alertRulesData.map((r) => r.id));

    // 1. key-check-logs -> license_keys
    expect(keyCheckLogsData.length).toBeGreaterThanOrEqual(2);
    for (const row of keyCheckLogsData) {
      expect(licenseKeyMap.has(row.licenseKeyId)).toBe(true);
    }

    // 2. email-templates -> 8 system templates
    expect(emailTemplatesData.length).toBe(8);
    expect(new Set(emailTemplatesData.map((t) => t.code)).size).toBe(8);

    // 3. alert-rules -> valid templateId & unique (ruleType, offsetDays)
    expect(alertRulesData.length).toBe(6);
    const seenOffsets = new Set<string>();
    for (const rule of alertRulesData) {
      expect(templateIds.has(rule.templateId)).toBe(true);
      const pair = `${rule.ruleType}:${rule.offsetDays}`;
      expect(seenOffsets.has(pair)).toBe(false);
      seenOffsets.add(pair);
    }

    // 4. email-logs -> valid customerId, templateId, alertRuleId
    expect(emailLogsData.length).toBeGreaterThanOrEqual(3);
    for (const log of emailLogsData) {
      if (log.customerId) expect(customerIds.has(log.customerId)).toBe(true);
      if (log.templateId) expect(templateIds.has(log.templateId)).toBe(true);
      if (log.alertRuleId) expect(alertRuleIds.has(log.alertRuleId)).toBe(true);
    }

    // 5. integration-sync-logs -> valid non-empty provider
    expect(integrationSyncLogsData.length).toBeGreaterThanOrEqual(1);
    for (const syncLog of integrationSyncLogsData) {
      expect(syncLog.provider.length).toBeGreaterThan(0);
    }

    // 6. audit-logs -> valid actor references & zero raw secrets
    expect(auditLogsData.length).toBeGreaterThanOrEqual(6);
    for (const audit of auditLogsData) {
      if (audit.actorType === "admin" && audit.actorId) {
        expect(adminIds.has(audit.actorId)).toBe(true);
      }
      if (audit.actorType === "portal" && audit.actorId) {
        expect(contactIds.has(audit.actorId)).toBe(true);
      }
      expect(JSON.stringify(audit.diffSummary)).not.toContain("enc:v1:");
    }
  });
});
