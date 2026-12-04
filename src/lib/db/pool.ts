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
  __cicLicensePgPoolKey?: string;
};

const txStorage = new AsyncLocalStorage<PoolClient>();

export type DatabasePoolMode = "auto" | "transaction" | "session";

export interface DatabaseHealthStatus {
  connected: boolean;
  schemaReady: boolean;
  tableCount: number;
  latencyMs: number;
}

function isServerlessRuntime(): boolean {
  return (
    process.env.VERCEL === "1" ||
    Boolean(process.env.VERCEL_ENV) ||
    Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME)
  );
}

/**
 * Automatically routes Supabase Supavisor hosts (`*.pooler.supabase.com:5432`)
 * to Transaction Mode (`:6543`) so Serverless Lambdas do not exhaust the tiny
 * 15-connection Session Mode cap (`EMAXCONNSESSION`).
 * All queries and `pg_advisory_xact_lock` calls in `cic_license` are 100% transaction-safe.
 */
export function resolvePoolConnectionString(
  connectionString: string,
  poolMode: DatabasePoolMode = "auto",
): string {
  if (poolMode === "session") {
    return connectionString;
  }

  try {
    const parsed = new URL(connectionString);
    const host = parsed.hostname.toLowerCase();
    const isSupabasePooler =
      host.endsWith(".pooler.supabase.com") || host.endsWith(".pooler.supabase.co");
    if (!isSupabasePooler) {
      return connectionString;
    }

    const shouldUseTransactionPort =
      poolMode === "transaction" || parsed.port === "" || parsed.port === "5432";
    if (shouldUseTransactionPort && parsed.port !== "6543") {
      parsed.port = "6543";
      return parsed.toString();
    }
    return connectionString;
  } catch {
    return connectionString;
  }
}

export function isTransientPoolSaturationError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: unknown; message?: unknown };
  const code = typeof err.code === "string" ? err.code : "";
  const msg = typeof err.message === "string" ? err.message.toLowerCase() : "";

  if (code === "53300" || code === "53400") return true;
  return (
    msg.includes("emaxconnsession") ||
    msg.includes("max clients reached") ||
    msg.includes("remaining connection slots") ||
    msg.includes("too many clients")
  );
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function withTransientPoolRetry<T>(operation: () => Promise<T>): Promise<T> {
  const backoffMs = [120, 280];
  let lastError: unknown;
  for (let attempt = 0; attempt <= backoffMs.length; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientPoolSaturationError(error) || attempt === backoffMs.length) {
        throw error;
      }
      const jitter = Math.floor(Math.random() * 60);
      await sleepMs((backoffMs[attempt] ?? 150) + jitter);
    }
  }
  throw lastError;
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
 * - Uses small `max` (`2` on Serverless, `4` locally) and short `idleTimeoutMillis`
 *   so idle sockets return promptly instead of holding pooler slots.
 * - Automatically routes `*.pooler.supabase.com:5432` to Transaction Mode `:6543`.
 */
export function getDbPool(): Pool {
  const env = loadServerEnv();
  const rawConnectionString = env.DATABASE_URL;
  if (!rawConnectionString) {
    throw new Error(
      "[DB Pool] Thiếu biến môi trường DATABASE_URL khi vận hành với DATA_SOURCE=db.",
    );
  }

  const connectionString = resolvePoolConnectionString(
    rawConnectionString,
    env.DATABASE_POOL_MODE,
  );
  const poolKey = `${connectionString}|${env.DATABASE_SSL ?? "auto"}`;

  if (
    globalForPg.__cicLicensePgPool &&
    globalForPg.__cicLicensePgPoolKey === poolKey
  ) {
    return globalForPg.__cicLicensePgPool;
  }

  const ssl = resolveDatabaseSslConfig(connectionString, env.DATABASE_SSL);
  const serverless = isServerlessRuntime();
  const pool = new Pool({
    connectionString,
    ssl,
    max: serverless ? 2 : 4,
    idleTimeoutMillis: serverless ? 5_000 : 15_000,
    connectionTimeoutMillis: 15_000,
    allowExitOnIdle: true,
  });

  // Prevent unhandled idle socket error events from crashing Serverless workers
  pool.on("error", () => {
    // Pool automatically evicts errored idle clients
  });

  globalForPg.__cicLicensePgPool = pool;
  globalForPg.__cicLicensePgPoolKey = poolKey;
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
  return withTransientPoolRetry(() => getDbPool().query<T>(sql, [...params]));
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

  const client = await withTransientPoolRetry(async () => {
    const conn = await getDbPool().connect();
    try {
      await conn.query("BEGIN");
      return conn;
    } catch (error) {
      conn.release();
      throw error;
    }
  });

  try {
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
  globalForPg.__cicLicensePgPoolKey = undefined;
  if (pool) {
    await pool.end();
  }
}
