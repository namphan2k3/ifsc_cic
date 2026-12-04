import { NextResponse } from "next/server";
import { loadServerEnv } from "@/lib/env";
import { pingDatabase } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export async function GET() {
  const env = loadServerEnv();
  const basePayload = {
    service: "cic-license-management",
    dataSource: env.DATA_SOURCE,
    schema: env.DB_SCHEMA,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
  };

  if (env.DATA_SOURCE !== "db") {
    return NextResponse.json({
      status: "healthy",
      ...basePayload,
    });
  }

  const db = await pingDatabase();
  const healthy = db.connected && db.schemaReady;

  return NextResponse.json(
    {
      status: healthy ? "healthy" : "degraded",
      ...basePayload,
      db: {
        connected: db.connected,
        schemaReady: db.schemaReady,
        tableCount: db.tableCount,
        latencyMs: db.latencyMs,
      },
    },
    { status: healthy ? 200 : 503 },
  );
}
