import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import {
  ERP_DEMO_CONTACTS,
  ERP_DEMO_CONTRACTS,
  ERP_DEMO_CUSTOMERS,
  ERP_DEMO_KEY_POOL,
  ERP_DEMO_LICENSE_KEYS,
  ERP_DEMO_PRODUCTS,
  ERP_DEMO_SYNC_LOG,
} from "./erp-demo-samples.mjs";

const ROOT_DIR = process.cwd();
const MOCK_DIR = path.join(ROOT_DIR, "src", "mocks", "data");

function loadEnvLocalIfPresent() {
  const envPath = path.join(ROOT_DIR, ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf-8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function readJson(filename) {
  return JSON.parse(fs.readFileSync(path.join(MOCK_DIR, filename), "utf-8"));
}

function resolveSsl(url) {
  if (process.env.DATABASE_SSL === "false") return false;
  const lower = url.toLowerCase();
  if (
    process.env.DATABASE_SSL === "true" ||
    lower.includes("supabase.com") ||
    lower.includes("supabase.co") ||
    lower.includes("sslmode=require")
  ) {
    return { rejectUnauthorized: false };
  }
  return false;
}

async function seedAll(client) {
  const counts = {};

  // 1. admin_users
  const adminUsers = readJson("admin-users.json");
  for (const u of adminUsers) {
    await client.query(
      `INSERT INTO cic_license.admin_users
        (id, username, email, full_name, password_hash, role, unit_code, is_active, last_login_at, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT DO NOTHING`,
      [
        u.id,
        u.username,
        u.email,
        u.fullName,
        u.passwordHash,
        u.role,
        u.unitCode ?? null,
        u.isActive ?? true,
        u.lastLoginAt ?? null,
        u.createdAt,
        u.updatedAt,
      ],
    );
  }
  counts.admin_users = adminUsers.length;

  // 2. license_catalogs
  const catalogs = readJson("catalogs.json");
  for (const c of catalogs) {
    await client.query(
      `INSERT INTO cic_license.license_catalogs
        (id, catalog_type, code, name, meta_json, sort_order, is_active, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9)
       ON CONFLICT DO NOTHING`,
      [
        c.id,
        c.catalogType,
        c.code,
        c.name,
        JSON.stringify(c.metaJson ?? {}),
        c.sortOrder ?? 0,
        c.isActive ?? true,
        c.createdAt,
        c.updatedAt,
      ],
    );
  }
  counts.license_catalogs = catalogs.length;

  // 3. products (base demo + ERP-synced demo samples)
  const products = [...readJson("products.json"), ...ERP_DEMO_PRODUCTS];
  for (const p of products) {
    await client.query(
      `INSERT INTO cic_license.products
        (id, code, name, vendor_name, category_name, version, license_model, delivery_method,
         expiry_mode, default_duration_months, unit_label, installer_url, guide_url,
         deactivation_note, status, data_origin, erp_product_id, note, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
       ON CONFLICT DO NOTHING`,
      [
        p.id,
        p.code,
        p.name,
        p.vendorName,
        p.categoryName ?? null,
        p.version ?? null,
        p.licenseModel ?? "standalone",
        p.deliveryMethod ?? null,
        p.expiryMode ?? "fixed_months",
        p.defaultDurationMonths ?? null,
        p.unitLabel ?? "Bộ",
        p.installerUrl ?? null,
        p.guideUrl ?? null,
        p.deactivationNote ?? null,
        p.status ?? "active",
        p.dataOrigin ?? "manual",
        p.erpProductId ?? null,
        p.note ?? null,
        p.createdAt,
        p.updatedAt,
      ],
    );
  }
  counts.products = products.length;

  // 4. customers (base demo + ERP-synced demo companies)
  const customers = [...readJson("customers.json"), ...ERP_DEMO_CUSTOMERS];
  for (const c of customers) {
    await client.query(
      `INSERT INTO cic_license.customers
        (id, tax_code, entity_type, company_name, short_name, company_role, province, address,
         representative_name, representative_title, phone, email, website, lead_unit,
         sale_owner_name, sale_owner_email, data_origin, erp_company_id, erp_synced_at, note,
         created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
       ON CONFLICT DO NOTHING`,
      [
        c.id,
        c.taxCode,
        c.entityType ?? "enterprise",
        c.companyName,
        c.shortName ?? null,
        c.companyRole ?? "customer",
        c.province ?? null,
        c.address ?? null,
        c.representativeName ?? null,
        c.representativeTitle ?? null,
        c.phone ?? null,
        c.email ?? null,
        c.website ?? null,
        c.leadUnit ?? null,
        c.saleOwnerName ?? null,
        c.saleOwnerEmail ?? null,
        c.dataOrigin ?? "manual",
        c.erpCompanyId ?? null,
        c.erpSyncedAt ?? null,
        c.note ?? null,
        c.createdAt,
        c.updatedAt,
      ],
    );
  }
  counts.customers = customers.length;

  // 5. customer_contacts
  const contacts = [...readJson("customer-contacts.json"), ...ERP_DEMO_CONTACTS];
  for (const ct of contacts) {
    await client.query(
      `INSERT INTO cic_license.customer_contacts
        (id, customer_id, full_name, position, email, phone, can_login, is_active, username,
         password_hash, data_origin, erp_contact_id, last_login_at, note, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       ON CONFLICT DO NOTHING`,
      [
        ct.id,
        ct.customerId,
        ct.fullName,
        ct.position ?? null,
        ct.email,
        ct.phone ?? null,
        ct.canLogin ?? false,
        ct.isActive ?? true,
        ct.username ?? null,
        ct.passwordHash ?? null,
        ct.dataOrigin ?? "manual",
        ct.erpContactId ?? null,
        ct.lastLoginAt ?? null,
        ct.note ?? null,
        ct.createdAt,
        ct.updatedAt,
      ],
    );
  }
  counts.customer_contacts = contacts.length;

  // 6. contracts & contract_items
  const contracts = [...readJson("contracts.json"), ...ERP_DEMO_CONTRACTS];
  let itemCount = 0;
  for (const hd of contracts) {
    await client.query(
      `INSERT INTO cic_license.contracts
        (id, contract_code, customer_id, buyer_customer_id, signed_date, contract_status,
         lead_unit, sale_owner_name, sale_owner_email, data_origin, erp_contract_id,
         erp_synced_at, erp_raw_snapshot, note, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,$15,$16)
       ON CONFLICT DO NOTHING`,
      [
        hd.id,
        hd.contractCode,
        hd.customerId,
        hd.buyerCustomerId ?? null,
        hd.signedDate ?? null,
        hd.contractStatus ?? "active",
        hd.leadUnit ?? null,
        hd.saleOwnerName ?? null,
        hd.saleOwnerEmail ?? null,
        hd.dataOrigin ?? "manual",
        hd.erpContractId ?? null,
        hd.erpSyncedAt ?? null,
        hd.erpRawSnapshot ? JSON.stringify(hd.erpRawSnapshot) : null,
        hd.note ?? null,
        hd.createdAt,
        hd.updatedAt,
      ],
    );

    for (const it of hd.items ?? []) {
      await client.query(
        `INSERT INTO cic_license.contract_items
          (id, contract_id, product_id, product_name_snapshot, vendor_supplier, delivery_method,
           version, license_duration_label, warranty_info, quantity, issued_count, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         ON CONFLICT DO NOTHING`,
        [
          it.id,
          hd.id,
          it.productId ?? null,
          it.productNameSnapshot,
          it.vendorSupplier ?? null,
          it.deliveryMethod ?? null,
          it.version ?? null,
          it.licenseDurationLabel ?? null,
          it.warrantyInfo ?? null,
          it.quantity,
          it.issuedCount ?? 0,
          it.createdAt ?? hd.createdAt,
        ],
      );
      itemCount += 1;
    }
  }
  counts.contracts = contracts.length;
  counts.contract_items = itemCount;

  // 7. license_keys (must precede key_pool due to allocated_license_key_id FK)
  const licenseKeys = [...readJson("license-keys.json"), ...ERP_DEMO_LICENSE_KEYS];
  for (const k of licenseKeys) {
    await client.query(
      `INSERT INTO cic_license.license_keys
        (id, customer_id, contract_id, contract_item_id, is_cic_provided, product_id,
         custom_product_name, custom_vendor_name, custom_vendor_contact, key_code,
         delivery_method, license_type_label, version, warranty_info, vendor_status,
         issued_at, activated_at, expired_at, last_checked_at, sale_owner_email, admin_note,
         usage_status, pc_name, mac_address, end_user_name, end_user_email, end_user_phone,
         department, customer_note, updated_by_actor, checkin_token_hash, checkin_expires_at,
         checkin_completed_at, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,
               $22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35)
       ON CONFLICT DO NOTHING`,
      [
        k.id,
        k.customerId,
        k.contractId ?? null,
        k.contractItemId ?? null,
        k.isCicProvided ?? true,
        k.productId ?? null,
        k.customProductName ?? null,
        k.customVendorName ?? null,
        k.customVendorContact ?? null,
        k.keyCode,
        k.deliveryMethod ?? null,
        k.licenseTypeLabel ?? null,
        k.version ?? null,
        k.warrantyInfo ?? null,
        k.vendorStatus ?? "initialized",
        k.issuedAt ?? null,
        k.activatedAt ?? null,
        k.expiredAt ?? null,
        k.lastCheckedAt ?? null,
        k.saleOwnerEmail ?? null,
        k.adminNote ?? null,
        k.usageStatus ?? "unused",
        k.pcName ?? null,
        k.macAddress ?? null,
        k.endUserName ?? null,
        k.endUserEmail ?? null,
        k.endUserPhone ?? null,
        k.department ?? null,
        k.customerNote ?? null,
        k.updatedByActor ?? null,
        k.checkinTokenHash ?? null,
        k.checkinExpiresAt ?? null,
        k.checkinCompletedAt ?? null,
        k.createdAt,
        k.updatedAt,
      ],
    );
  }
  counts.license_keys = licenseKeys.length;

  // 8. key_pool (Perpetual / Demo stock only per BD-19)
  const keyPool = [...readJson("key-pool.json"), ...ERP_DEMO_KEY_POOL];
  for (const kp of keyPool) {
    await client.query(
      `INSERT INTO cic_license.key_pool
        (id, product_id, key_code, version, license_type_label, pool_status, vendor_status,
         expired_at, allocated_license_key_id, allocated_at, imported_by, note, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       ON CONFLICT DO NOTHING`,
      [
        kp.id,
        kp.productId,
        kp.keyCode,
        kp.version ?? null,
        kp.licenseTypeLabel ?? null,
        kp.poolStatus ?? "in_stock",
        kp.vendorStatus ?? "initialized",
        kp.expiredAt ?? null,
        kp.allocatedLicenseKeyId ?? null,
        kp.allocatedAt ?? null,
        kp.importedBy ?? null,
        kp.note ?? null,
        kp.createdAt,
        kp.updatedAt,
      ],
    );
  }
  counts.key_pool = keyPool.length;

  // 9. handover_documents (insert base docs first so replaces_doc_id self-FK succeeds)
  const docs = readJson("handover-documents.json");
  const docsOrdered = [
    ...docs.filter((d) => !d.replacesDocId),
    ...docs.filter((d) => Boolean(d.replacesDocId)),
  ];
  for (const d of docsOrdered) {
    await client.query(
      `INSERT INTO cic_license.handover_documents
        (id, doc_type, doc_number, verification_code, customer_id, contract_id,
         contract_code_snapshot, contract_signed_date_snapshot, issue_place, issue_date,
         legal_bases_json, sender_rep_name, sender_rep_title, sender_auth_note,
         receiver_rep_name, receiver_rep_title, receiver_it_contact, customer_snapshot,
         key_display_mode, copies_count, bilingual_mode, items_snapshot, license_key_ids,
         doc_status, revoked_reason, revoked_at, replaces_doc_id, created_by, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15,$16,$17,$18::jsonb,
               $19,$20,$21,$22::jsonb,$23::uuid[],$24,$25,$26,$27,$28,$29,$30)
       ON CONFLICT DO NOTHING`,
      [
        d.id,
        d.docType,
        d.docNumber,
        d.verificationCode,
        d.customerId,
        d.contractId ?? null,
        d.contractCodeSnapshot ?? null,
        d.contractSignedDateSnapshot ?? null,
        d.issuePlace ?? "Hà Nội",
        d.issueDate,
        JSON.stringify(d.legalBasesJson ?? []),
        d.senderRepName,
        d.senderRepTitle,
        d.senderAuthNote ?? null,
        d.receiverRepName ?? null,
        d.receiverRepTitle ?? null,
        d.receiverItContact ?? null,
        JSON.stringify(d.customerSnapshot ?? {}),
        d.keyDisplayMode,
        d.copiesCount ?? 4,
        d.bilingualMode ?? false,
        JSON.stringify(d.itemsSnapshot ?? []),
        d.licenseKeyIds ?? [],
        d.docStatus ?? "issued",
        d.revokedReason ?? null,
        d.revokedAt ?? null,
        d.replacesDocId ?? null,
        d.createdBy ?? null,
        d.createdAt,
        d.updatedAt,
      ],
    );
  }
  counts.handover_documents = docs.length;

  // 10. support_requests
  const tickets = readJson("support-requests.json");
  for (const t of tickets) {
    await client.query(
      `INSERT INTO cic_license.support_requests
        (id, ticket_code, customer_id, contact_id, license_key_id, request_type, subject,
         description, old_pc_info, new_pc_info, status, admin_reply, handled_by, resolved_at,
         created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       ON CONFLICT DO NOTHING`,
      [
        t.id,
        t.ticketCode,
        t.customerId,
        t.contactId ?? null,
        t.licenseKeyId ?? null,
        t.requestType,
        t.subject,
        t.description,
        t.oldPcInfo ?? null,
        t.newPcInfo ?? null,
        t.status ?? "open",
        t.adminReply ?? null,
        t.handledBy ?? null,
        t.resolvedAt ?? null,
        t.createdAt,
        t.updatedAt,
      ],
    );
  }
  counts.support_requests = tickets.length;

  // 11. email_templates
  const templates = readJson("email-templates.json");
  for (const tpl of templates) {
    await client.query(
      `INSERT INTO cic_license.email_templates
        (id, code, name, template_type, is_system_template, subject_template, body_html_template, is_active, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT DO NOTHING`,
      [
        tpl.id,
        tpl.code,
        tpl.name,
        tpl.templateType,
        tpl.isSystemTemplate ?? true,
        tpl.subjectTemplate,
        tpl.bodyHtmlTemplate,
        tpl.isActive ?? true,
        tpl.updatedAt,
      ],
    );
  }
  counts.email_templates = templates.length;

  // 12. alert_rules
  const rules = readJson("alert-rules.json");
  for (const r of rules) {
    await client.query(
      `INSERT INTO cic_license.alert_rules
        (id, name, rule_type, offset_days, template_id, notify_customer, notify_sale_owner, cc_emails, is_active, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT DO NOTHING`,
      [
        r.id,
        r.name,
        r.ruleType,
        r.offsetDays,
        r.templateId,
        r.notifyCustomer ?? true,
        r.notifySaleOwner ?? true,
        r.ccEmails ?? null,
        r.isActive ?? true,
        r.updatedAt,
      ],
    );
  }
  counts.alert_rules = rules.length;

  // 13. email_logs
  const emailLogs = readJson("email-logs.json");
  for (const log of emailLogs) {
    await client.query(
      `INSERT INTO cic_license.email_logs
        (id, customer_id, template_id, alert_rule_id, recipient_to, recipient_cc, subject,
         body_html, trigger_type, trigger_milestone_days, status, retry_count, error_message,
         sent_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       ON CONFLICT DO NOTHING`,
      [
        log.id,
        log.customerId ?? null,
        log.templateId ?? null,
        log.alertRuleId ?? null,
        log.recipientTo,
        log.recipientCc ?? null,
        log.subject,
        log.bodyHtml,
        log.triggerType,
        log.triggerMilestoneDays ?? null,
        log.status ?? "sent",
        log.retryCount ?? 0,
        log.errorMessage ?? null,
        log.sentAt ?? null,
        log.createdAt,
      ],
    );
  }
  counts.email_logs = emailLogs.length;

  // 14. key_check_logs
  const checkLogs = readJson("key-check-logs.json");
  for (const cl of checkLogs) {
    await client.query(
      `INSERT INTO cic_license.key_check_logs
        (id, license_key_id, vendor_status, raw_payload, checked_by, checked_at)
       VALUES ($1,$2,$3,$4::jsonb,$5,$6)
       ON CONFLICT DO NOTHING`,
      [
        cl.id,
        cl.licenseKeyId,
        cl.vendorStatus,
        JSON.stringify(cl.rawPayload ?? {}),
        cl.checkedBy ?? null,
        cl.checkedAt,
      ],
    );
  }
  counts.key_check_logs = checkLogs.length;

  // 15. integration_sync_logs (base demo + ERP mirror sync log)
  const syncLogs = [...readJson("integration-sync-logs.json"), ERP_DEMO_SYNC_LOG];
  for (const sl of syncLogs) {
    await client.query(
      `INSERT INTO cic_license.integration_sync_logs
        (id, provider, sync_mode, status, records_processed, records_created, records_updated,
         error_details, triggered_by, started_at, finished_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11)
       ON CONFLICT DO NOTHING`,
      [
        sl.id,
        sl.provider,
        sl.syncMode,
        sl.status,
        sl.recordsProcessed ?? 0,
        sl.recordsCreated ?? 0,
        sl.recordsUpdated ?? 0,
        sl.errorDetails ? JSON.stringify(sl.errorDetails) : null,
        sl.triggeredBy ?? null,
        sl.startedAt,
        sl.finishedAt ?? null,
      ],
    );
  }
  counts.integration_sync_logs = syncLogs.length;

  // 16. audit_logs
  const auditLogs = readJson("audit-logs.json");
  for (const al of auditLogs) {
    await client.query(
      `INSERT INTO cic_license.audit_logs
        (id, actor_type, actor_id, actor_name, action, entity_type, entity_id, diff_summary, ip_address, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10)
       ON CONFLICT DO NOTHING`,
      [
        al.id,
        al.actorType,
        al.actorId ?? null,
        al.actorName ?? null,
        al.action,
        al.entityType,
        al.entityId ?? null,
        JSON.stringify(al.diffSummary ?? {}),
        al.ipAddress ?? null,
        al.createdAt,
      ],
    );
  }
  counts.audit_logs = auditLogs.length;

  // 17. system_settings (BD-18: vendor OpenAPI OFF by default; exact keys matching systemSettingsService)
  const defaultSettings = [
    {
      key: "vendor_api_config",
      valueJson: {
        enabled: false,
        mode: "sandbox",
        baseUrl: "",
        accessKeyIdEncrypted: "",
        accessKeySecretEncrypted: "",
        timeoutMs: 8000,
        batchLimit: 200,
        concurrency: 5,
      },
    },
    {
      key: "smtp_config",
      valueJson: {
        mode: "simulated",
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        user: "",
        passEncrypted: "",
        fromName: "CIC Technology & Consultancy",
        fromAddress: "noreply@cic.com.vn",
        adminNotificationEmail: "info@cic.com.vn",
        testRedirectEmail: "",
      },
    },
    {
      key: "cic_erp_config",
      valueJson: {
        enabled: false,
        apiUrl: "https://erp.cic.com.vn/api/v1/software-contracts",
        readOnlyTokenEncrypted: "",
        timeoutMs: 10000,
        syncIntervalMinutes: 60,
      },
    },
  ];
  for (const s of defaultSettings) {
    await client.query(
      `INSERT INTO cic_license.system_settings (key, value_json, updated_by, updated_at)
       VALUES ($1, $2::jsonb, 'Demo Seed Script', NOW())
       ON CONFLICT (key) DO NOTHING`,
      [s.key, JSON.stringify(s.valueJson)],
    );
  }
  counts.system_settings = defaultSettings.length;

  return counts;
}

async function main() {
  loadEnvLocalIfPresent();

  if (process.env.NODE_ENV === "production") {
    console.error("[db:seed:demo] BLOCKED: Demo seeding is strictly forbidden when NODE_ENV=production.");
    process.exit(1);
  }
  if (process.env.ALLOW_DEMO_SEED !== "true") {
    console.error(
      "[db:seed:demo] SAFETY GUARD: Set ALLOW_DEMO_SEED=true explicitly to confirm seeding a Demo/Staging DB.",
    );
    process.exit(1);
  }

  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    console.error("[db:seed:demo] ERROR: Missing DATABASE_URL (set env or .env.local).");
    process.exit(1);
  }

  const pool = new Pool({
    connectionString,
    ssl: resolveSsl(connectionString),
    max: 2,
    connectionTimeoutMillis: 15_000,
  });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const seededCounts = await seedAll(client);
    await client.query("COMMIT");
    console.log("[db:seed:demo] SUCCESS (idempotent ON CONFLICT DO NOTHING):", seededCounts);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[db:seed:demo] FAILED:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
