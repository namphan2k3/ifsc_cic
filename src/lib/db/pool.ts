import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import {
  Pool,
  types as pgTypes,
  type PoolClient,
  type QueryResult,
  type QueryResultRow,
} from "pg";
import { loadServerEnv } from "@/lib/env";

// Preserve PostgreSQL DATE (OID 1082) as raw "YYYY-MM-DD" strings to prevent
// local-timezone (+07:00) off-by-one shifts when converting via `.toISOString()`.
pgTypes.setTypeParser(1082, (value: string) => value);

const globalForPg = globalThis as typeof globalThis & {
  __cicLicensePgPool?: Pool;
  __cicLicensePgPoolUrl?: string;
};

const txStorage = new AsyncLocalStorage<PoolClient>();

export interface DatabaseHealthStatus {
  connected: boolean;
  schemaReady: boolean;
  tableCount: number;
  latencyMs: number;
}

/**
 * Resolves TLS configuration for PostgreSQL connections.
 * Automatically enables TLS when `DATABASE_SSL=true` or when connecting to
 * managed cloud hosts such as Supabase Cloud (`*.supabase.com`, `*.supabase.co`).
 */
export function resolveDatabaseSslConfig(
  connectionString: string,
  databaseSslFlag?: string,
): false | { rejectUnauthorized: boolean } {
  if (databaseSslFlag === "false") {
    return false;
  }
  const lower = connectionString.toLowerCase();
  const isCloudHost =
    lower.includes("supabase.com") ||
    lower.includes("supabase.co") ||
    lower.includes("sslmode=require");
  if (databaseSslFlag === "true" || isCloudHost) {
    return { rejectUnauthorized: false };
  }
  return false;
}

/**
 * Returns the shared singleton PostgreSQL Pool strictly for `cic_license.*` queries.
 * Pool size is intentionally small (`max: 5`) to stay safe on Vercel Serverless +
 * Supabase Pooler while preserving concurrency for FIFO & Quick Handover transactions.
 */
export function getDbPool(): Pool {
  const env = loadServerEnv();
  const connectionString = env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "[DB Pool] Thiếu biến môi trường DATABASE_URL khi vận hành với DATA_SOURCE=db.",
    );
  }

  if (
    globalForPg.__cicLicensePgPool &&
    globalForPg.__cicLicensePgPoolUrl === connectionString
  ) {
    return globalForPg.__cicLicensePgPool;
  }

  const ssl = resolveDatabaseSslConfig(connectionString, env.DATABASE_SSL);
  const pool = new Pool({
    connectionString,
    ssl,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
    allowExitOnIdle: true,
  });

  globalForPg.__cicLicensePgPool = pool;
  globalForPg.__cicLicensePgPoolUrl = connectionString;
  return pool;
}

/**
 * Executes a parameterized SQL query using the active transaction client
 * (if inside `withDbTransaction`) or the shared pool.
 * Every SQL statement MUST explicitly prefix tables with `cic_license.<table_name>`.
 */
export async function dbQuery<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: readonly unknown[] = [],
): Promise<QueryResult<T>> {
  const activeClient = txStorage.getStore();
  if (activeClient) {
    return activeClient.query<T>(sql, [...params]);
  }
  return getDbPool().query<T>(sql, [...params]);
}

export async function dbQueryOne<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: readonly unknown[] = [],
): Promise<T | null> {
  const result = await dbQuery<T>(sql, params);
  return result.rows[0] ?? null;
}

export async function dbExec(
  sql: string,
  params: readonly unknown[] = [],
): Promise<number> {
  const result = await dbQuery(sql, params);
  return result.rowCount ?? 0;
}

/**
 * Runs `fn` inside a PostgreSQL transaction (`BEGIN ... COMMIT / ROLLBACK`).
 * Nested calls automatically reuse the enclosing transaction client so multi-repo
 * services (Quick Handover, FIFO withdrawal, NĐ 30 numbering, Email Digest)
 * stay 100% atomic without changing repository method signatures.
 */
export async function withDbTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const existingClient = txStorage.getStore();
  if (existingClient) {
    return fn(existingClient);
  }

  const client = await getDbPool().connect();
  try {
    await client.query("BEGIN");
    const result = await txStorage.run(client, () => fn(client));
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve original error if rollback fails on dropped connection
    }
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Runs `fn` inside a PostgreSQL transaction when `DATA_SOURCE === "db"`,
 * or executes `fn` directly in `mock` mode without opening a database pool.
 */
export async function withOptionalDbTransaction<T>(
  fn: () => Promise<T>,
): Promise<T> {
  if (loadServerEnv().DATA_SOURCE !== "db") {
    return fn();
  }
  return withDbTransaction(() => fn());
}

/**
 * Lightweight readiness probe for `GET /api/health` when `DATA_SOURCE=db`.
 * Never exposes connection strings, credentials, or raw stack traces.
 */
export async function pingDatabase(): Promise<DatabaseHealthStatus> {
  const startedAt = Date.now();
  try {
    await dbQuery("SELECT 1 AS ok");
    const countRow = await dbQueryOne<{ table_count: string }>(
      `SELECT COUNT(*)::TEXT AS table_count
       FROM information_schema.tables
       WHERE table_schema = 'cic_license'
         AND table_type = 'BASE TABLE'`,
    );
    const tableCount = Number.parseInt(countRow?.table_count ?? "0", 10) || 0;
    return {
      connected: true,
      schemaReady: tableCount >= 18,
      tableCount,
      latencyMs: Date.now() - startedAt,
    };
  } catch {
    return {
      connected: false,
      schemaReady: false,
      tableCount: 0,
      latencyMs: Date.now() - startedAt,
    };
  }
}

export async function closeDbPool(): Promise<void> {
  const pool = globalForPg.__cicLicensePgPool;
  globalForPg.__cicLicensePgPool = undefined;
  globalForPg.__cicLicensePgPoolUrl = undefined;
  if (pool) {
    await pool.end();
  }
}
