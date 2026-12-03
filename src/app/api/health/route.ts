import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { ensureDatabaseReady, getDb } from "@/db";
import { getLlmStatus } from "@/lib/llm";

export const dynamic = "force-dynamic";

export async function GET() {
  let dbConnected = false;
  let dbError: string | null = null;

  try {
    await ensureDatabaseReady();
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    dbConnected = true;
  } catch (err) {
    dbError = err instanceof Error ? err.message : "Database check failed";
  }

  const llm = getLlmStatus();

  return NextResponse.json(
    {
      status: dbConnected ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      database: {
        connected: dbConnected,
        error: dbError,
      },
      llm,
    },
    { status: dbConnected ? 200 : 503 }
  );
}
