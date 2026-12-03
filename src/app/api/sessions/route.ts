import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { ensureDatabaseReady, getDb } from "@/db";
import { practiceSessions, type IeltsModule } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureDatabaseReady();
    const db = getDb();
    const moduleFilter = request.nextUrl.searchParams.get("module") as
      | IeltsModule
      | null;

    const query = moduleFilter
      ? db
          .select()
          .from(practiceSessions)
          .where(eq(practiceSessions.module, moduleFilter))
          .orderBy(desc(practiceSessions.createdAt))
          .limit(50)
      : db
          .select()
          .from(practiceSessions)
          .orderBy(desc(practiceSessions.createdAt))
          .limit(50);

    const sessions = await query;
    return NextResponse.json({ sessions });
  } catch (err) {
    console.error("Sessions GET error:", err);
    return NextResponse.json(
      { error: "Failed to load practice sessions" },
      { status: 500 }
    );
  }
}
