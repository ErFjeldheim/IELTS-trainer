import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { ensureDatabaseReady, getDb } from "@/db";
import { practiceSessions } from "@/db/schema";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDatabaseReady();
    const { id } = await context.params;
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return NextResponse.json({ error: "Invalid session ID" }, { status: 400 });
    }

    const db = getDb();
    await db
      .delete(practiceSessions)
      .where(eq(practiceSessions.id, numericId));

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("Session DELETE error:", err);
    return NextResponse.json(
      { error: "Failed to delete session" },
      { status: 500 }
    );
  }
}
