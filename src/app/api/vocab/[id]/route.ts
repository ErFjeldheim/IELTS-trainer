import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { ensureDatabaseReady, getDb } from "@/db";
import { vocabItems } from "@/db/schema";

const patchVocabSchema = z.object({
  mastered: z.boolean().optional(),
  incrementReview: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDatabaseReady();
    const { id } = await context.params;
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return NextResponse.json({ error: "Invalid vocab ID" }, { status: 400 });
    }

    const body = patchVocabSchema.parse(await request.json());
    const db = getDb();

    const [updated] = await db
      .update(vocabItems)
      .set({
        ...(typeof body.mastered === "boolean" ? { mastered: body.mastered } : {}),
        ...(body.incrementReview
          ? { reviewCount: sql`${vocabItems.reviewCount} + 1` }
          : {}),
      })
      .where(eq(vocabItems.id, numericId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    return NextResponse.json({ item: updated });
  } catch (err) {
    console.error("Vocab PATCH error:", err);
    return NextResponse.json(
      { error: "Failed to update vocabulary item" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDatabaseReady();
    const { id } = await context.params;
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return NextResponse.json({ error: "Invalid vocab ID" }, { status: 400 });
    }

    const db = getDb();
    await db.delete(vocabItems).where(eq(vocabItems.id, numericId));
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("Vocab DELETE error:", err);
    return NextResponse.json(
      { error: "Failed to delete vocabulary item" },
      { status: 500 }
    );
  }
}
