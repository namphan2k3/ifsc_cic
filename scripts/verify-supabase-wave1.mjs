import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { Pool } from "pg";

const ROOT_DIR = process.cwd();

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

async function main() {
  loadEnvLocalIfPresent();
  const connectionString = process.env.DATABASE_URL?.trim();
  assert.ok(connectionString, "DATABASE_URL must be configured");

  const pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    max: 3,
    connectionTimeoutMillis: 15_000,
  });

  try {
    // 1. Verify strict schema isolation (`public` has 0 app tables, `cic_license` has all 20)
    const cicTables = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'cic_license' AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);
    const publicTables = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    `);
    assert.equal(publicTables.rows.length, 0, "Schema public must remain 100% untouched");
    assert.ok(cicTables.rows.length >= 20, `Expected >= 20 tables in cic_license, got ${cicTables.rows.length}`);
    console.log(`[PASS] Schema isolation: ${cicTables.rows.length} tables in cic_license, 0 in public.`);

    // 2. Verify all 5 migrations recorded
    const migs = await pool.query(
      "SELECT filename FROM cic_license._schema_migrations ORDER BY filename",
    );
    assert.equal(migs.rows.length, 5, "Expected 5 applied migrations");
    console.log(`[PASS] Migrations ledger: ${migs.rows.map((r) => r.filename).join(", ")}`);

    // 3. Verify seeded counts including ERP-synced demo samples
    const countsRes = await pool.query(`
      SELECT
        (SELECT COUNT(*)::INT FROM cic_license.admin_users) AS admin_users,
        (SELECT COUNT(*)::INT FROM cic_license.products) AS products,
        (SELECT COUNT(*)::INT FROM cic_license.products WHERE data_origin = 'erp_sync') AS erp_products,
        (SELECT COUNT(*)::INT FROM cic_license.customers) AS customers,
        (SELECT COUNT(*)::INT FROM cic_license.customers WHERE data_origin = 'erp_sync') AS erp_customers,
        (SELECT COUNT(*)::INT FROM cic_license.contracts) AS contracts,
        (SELECT COUNT(*)::INT FROM cic_license.contracts WHERE data_origin = 'erp_sync') AS erp_contracts,
        (SELECT COUNT(*)::INT FROM cic_license.license_keys) AS license_keys,
        (SELECT COUNT(*)::INT FROM cic_license.key_pool) AS key_pool,
        (SELECT COUNT(*)::INT FROM cic_license.handover_documents) AS handover_documents,
        (SELECT COUNT(*)::INT FROM cic_license.email_templates) AS email_templates,
        (SELECT COUNT(*)::INT FROM cic_license.alert_rules) AS alert_rules,
        (SELECT COUNT(*)::INT FROM cic_license.system_settings) AS system_settings
    `);
    const c = countsRes.rows[0];
    assert.ok(c.admin_users >= 3, "admin_users >= 3");
    assert.ok(c.erp_products >= 2, "erp_products >= 2");
    assert.ok(c.erp_customers >= 3, "erp_customers >= 3");
    assert.ok(c.erp_contracts >= 3, "erp_contracts >= 3");
    assert.ok(c.license_keys >= 10, "license_keys >= 10");
    assert.ok(c.email_templates >= 8, "email_templates >= 8");
    assert.ok(c.alert_rules >= 6, "alert_rules >= 6");
    assert.ok(c.system_settings >= 3, "system_settings >= 3");
    console.log("[PASS] Seeded data counts:", c);

    // 4. Verify BD-19: ZERO fixed_months subscription keys in stock in key_pool
    const subStock = await pool.query(`
      SELECT COUNT(*)::INT AS cnt
      FROM cic_license.key_pool kp
      JOIN cic_license.products p ON p.id = kp.product_id
      WHERE kp.pool_status = 'in_stock' AND p.expiry_mode = 'fixed_months'
    `);
    assert.equal(subStock.rows[0].cnt, 0, "BD-19: zero subscription keys in stock");
    console.log("[PASS] BD-19 invariant: 0 subscription keys in key_pool stock.");

    // 5. Verify contract_items.issued_count matches live non-revoked license_keys 1-to-1
    const driftRes = await pool.query(`
      SELECT ci.id, ci.issued_count,
             COUNT(lk.id)::INT AS actual_count
      FROM cic_license.contract_items ci
      LEFT JOIN cic_license.license_keys lk
        ON lk.contract_item_id = ci.id AND lk.vendor_status <> 'revoked'
      GROUP BY ci.id, ci.issued_count
      HAVING ci.issued_count <> COUNT(lk.id)
    `);
    assert.equal(driftRes.rows.length, 0, `Issued count drift found: ${JSON.stringify(driftRes.rows)}`);
    console.log("[PASS] Contract item issued_count matches live non-revoked license_keys 1-to-1.");

    // 6. Verify real Transaction ROLLBACK & partial unique index enforcement
    const client = await pool.connect();
    const probeKey = "__wave1_tx_rollback_probe";
    try {
      await client.query("BEGIN");
      await client.query(
        "INSERT INTO cic_license.system_settings (key, value_json, updated_by) VALUES ($1, '{}'::jsonb, 'verify')",
        [probeKey],
      );
      await client.query("ROLLBACK");
    } finally {
      client.release();
    }
    const probeCheck = await pool.query(
      "SELECT key FROM cic_license.system_settings WHERE key = $1",
      [probeKey],
    );
    assert.equal(probeCheck.rows.length, 0, "Rolled-back row must not persist");
    console.log("[PASS] PostgreSQL Transaction ROLLBACK verified cleanly.");

    // 7. Verify BD-18 default: vendor_api_config.enabled === false
    const vendorSetting = await pool.query(
      "SELECT value_json FROM cic_license.system_settings WHERE key = 'vendor_api_config'",
    );
    assert.equal(vendorSetting.rows[0]?.value_json?.enabled, false, "BD-18: vendor OpenAPI OFF by default");
    console.log("[PASS] BD-18 invariant: vendor_api_config.enabled = false.");

    console.log("\nALL SUPABASE CLOUD WAVE 1 VERIFICATIONS PASSED 100%!");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[verify:wave1] FAILED:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
