import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  closeDbPool,
  dbQueryOne,
  isTransientPoolSaturationError,
  pingDatabase,
  resolveDatabaseSslConfig,
  resolvePoolConnectionString,
  withDbTransaction,
} from "@/lib/db/pool";
import { GET as getHealth } from "@/app/api/health/route";

function loadDatabaseUrlFromEnvLocal(): string | undefined {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return undefined;
  for (const rawLine of fs.readFileSync(envPath, "utf-8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key === "DATABASE_URL") return value;
  }
  return undefined;
}

describe("Phase 5.4B Wave 1 — PostgreSQL Pool SSL Resolver & Health Endpoint", () => {
  it("enables TLS automatically for Supabase Cloud URLs and respects explicit DATABASE_SSL overrides", () => {
    expect(
      resolveDatabaseSslConfig(
        "postgresql://postgres.demo:pass@aws-1-ap-southeast-2.pooler.supabase.com:5432/postgres",
      ),
    ).toEqual({ rejectUnauthorized: false });

    expect(
      resolveDatabaseSslConfig(
        "postgresql://postgres:pass@db.demo.supabase.co:5432/postgres",
      ),
    ).toEqual({ rejectUnauthorized: false });

    expect(
      resolveDatabaseSslConfig("postgresql://postgres:pass@localhost:5432/cic"),
    ).toBe(false);

    expect(
      resolveDatabaseSslConfig("postgresql://postgres:pass@localhost:5432/cic", "true"),
    ).toEqual({ rejectUnauthorized: false });

    expect(
      resolveDatabaseSslConfig(
        "postgresql://postgres.demo:pass@aws-1-ap-southeast-2.pooler.supabase.com:5432/postgres",
        "false",
      ),
    ).toBe(false);
  });

  it("auto-routes Supabase Supavisor :5432 URLs to Transaction Mode :6543 and detects transient pool saturation errors", () => {
    expect(
      resolvePoolConnectionString(
        "postgresql://postgres.demo:pass@aws-1-ap-southeast-2.pooler.supabase.com:5432/postgres",
      ),
    ).toBe(
      "postgresql://postgres.demo:pass@aws-1-ap-southeast-2.pooler.supabase.com:6543/postgres",
    );

    expect(
      resolvePoolConnectionString(
        "postgresql://postgres.demo:pass@aws-1-ap-southeast-2.pooler.supabase.com:5432/postgres",
        "session",
      ),
    ).toBe(
      "postgresql://postgres.demo:pass@aws-1-ap-southeast-2.pooler.supabase.com:5432/postgres",
    );

    expect(
      resolvePoolConnectionString("postgresql://postgres:pass@localhost:5432/cic"),
    ).toBe("postgresql://postgres:pass@localhost:5432/cic");

    expect(
      isTransientPoolSaturationError({
        code: "XX000",
        message: "(EMAXCONNSESSION) max clients reached in session mode - max clients are limited to pool_size: 15",
      }),
    ).toBe(true);

    expect(
      isTransientPoolSaturationError({
        code: "23505",
        message: "duplicate key value violates unique constraint",
      }),
    ).toBe(false);
  });

  it("returns healthy JSON without leaking secrets when running in mock mode", async () => {
    const prevSource = process.env.DATA_SOURCE;
    process.env.DATA_SOURCE = "mock";
    try {
      const res = await getHealth();
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        status: string;
        dataSource: string;
        schema: string;
      };
      expect(body.status).toBe("healthy");
      expect(body.dataSource).toBe("mock");
      expect(body.schema).toBe("cic_license");
      expect(JSON.stringify(body)).not.toContain("postgresql://");
    } finally {
      if (prevSource === undefined) delete process.env.DATA_SOURCE;
      else process.env.DATA_SOURCE = prevSource;
    }
  });

  const liveIt = process.env.RUN_LIVE_DB_TEST === "true" ? it : it.skip;

  liveIt(
    "verifies live Supabase Cloud pingDatabase, GET /api/health (DATA_SOURCE=db), and nested withDbTransaction rollback",
    async () => {
      const dbUrl = loadDatabaseUrlFromEnvLocal();
      expect(dbUrl).toBeTruthy();

      const prevUrl = process.env.DATABASE_URL;
      const prevSource = process.env.DATA_SOURCE;
      process.env.DATABASE_URL = dbUrl;
      process.env.DATA_SOURCE = "db";

      try {
        const ping = await pingDatabase();
        expect(ping.connected).toBe(true);
        expect(ping.schemaReady).toBe(true);
        expect(ping.tableCount).toBeGreaterThanOrEqual(20);

        const res = await getHealth();
        expect(res.status).toBe(200);
        const body = (await res.json()) as {
          status: string;
          dataSource: string;
          db: { connected: boolean; schemaReady: boolean; tableCount: number };
        };
        expect(body.status).toBe("healthy");
        expect(body.dataSource).toBe("db");
        expect(body.db.connected).toBe(true);
        expect(body.db.schemaReady).toBe(true);
        expect(body.db.tableCount).toBeGreaterThanOrEqual(20);
        expect(JSON.stringify(body)).not.toContain("postgresql://");

        // Verify nested AsyncLocalStorage transaction + automatic ROLLBACK on throw
        const probeKey = "__vitest_wave1_nested_tx_probe";
        await expect(
          withDbTransaction(async () => {
            await withDbTransaction(async () => {
              await dbQueryOne(
                `INSERT INTO cic_license.system_settings (key, value_json, updated_by)
                 VALUES ($1, '{}'::jsonb, 'vitest')
                 RETURNING key`,
                [probeKey],
              );
            });
            throw new Error("FORCE_ROLLBACK_CHECK");
          }),
        ).rejects.toThrow("FORCE_ROLLBACK_CHECK");

        const afterRollback = await dbQueryOne<{ key: string }>(
          "SELECT key FROM cic_license.system_settings WHERE key = $1",
          [probeKey],
        );
        expect(afterRollback).toBeNull();
      } finally {
        await closeDbPool();
        if (prevUrl === undefined) delete process.env.DATABASE_URL;
        else process.env.DATABASE_URL = prevUrl;
        if (prevSource === undefined) delete process.env.DATA_SOURCE;
        else process.env.DATA_SOURCE = prevSource;
      }
    },
    20_000,
  );
});
