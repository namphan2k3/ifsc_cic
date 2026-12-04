import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

const ROOT_DIR = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT_DIR, "supabase", "migrations");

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

async function main() {
  loadEnvLocalIfPresent();
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    console.error("[db:migrate] ERROR: Missing DATABASE_URL (set env or .env.local).");
    process.exit(1);
  }

  const migrationFiles = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  if (migrationFiles.length === 0) {
    console.log("[db:migrate] No SQL migration files found.");
    return;
  }

  const pool = new Pool({
    connectionString,
    ssl: resolveSsl(connectionString),
    max: 2,
    connectionTimeoutMillis: 15_000,
  });

  const client = await pool.connect();
  try {
    // Ensure isolated schema and ledger table exist strictly inside `cic_license`
    await client.query("CREATE SCHEMA IF NOT EXISTS cic_license");
    await client.query(`
      CREATE TABLE IF NOT EXISTS cic_license._schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const appliedRes = await client.query(
      "SELECT filename FROM cic_license._schema_migrations",
    );
    const appliedSet = new Set(appliedRes.rows.map((r) => r.filename));

    let appliedNow = 0;
    let skipped = 0;

    for (const filename of migrationFiles) {
      if (appliedSet.has(filename)) {
        console.log(`[db:migrate] SKIP (already applied): ${filename}`);
        skipped += 1;
        continue;
      }

      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, filename), "utf-8");
      // Guardrail: verify migration never targets public or auth schemas
      if (/\b(public|auth)\.[a-z_]+/i.test(sql)) {
        throw new Error(
          `[db:migrate] SAFETY BLOCK: Migration "${filename}" references public/auth schema!`,
        );
      }

      console.log(`[db:migrate] APPLYING: ${filename} ...`);
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO cic_license._schema_migrations (filename) VALUES ($1) ON CONFLICT DO NOTHING",
          [filename],
        );
        await client.query("COMMIT");
        appliedNow += 1;
        console.log(`[db:migrate] APPLIED OK: ${filename}`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }

    const tableRes = await client.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'cic_license'
        AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);
    const publicRes = await client.query(`
      SELECT COUNT(*)::INT AS cnt
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
    `);

    console.log(
      `[db:migrate] DONE — applied: ${appliedNow}, skipped: ${skipped}, cic_license tables: ${tableRes.rows.length}, public tables untouched: ${publicRes.rows[0]?.cnt ?? 0}`,
    );
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[db:migrate] FAILED:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
