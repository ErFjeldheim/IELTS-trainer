import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { ensureDatabaseReady, getDb } from "@/db";
import { vocabItems } from "@/db/schema";

export const dynamic = "force-dynamic";

const createVocabSchema = z.object({
  term: z.string().trim().min(1).max(160),
  partOfSpeech: z.string().trim().max(60).optional().default("phrase"),
  definition: z.string().trim().min(1).max(400),
  example: z.string().trim().min(1).max(500),
  upgradeFrom: z.string().trim().max(160).optional().nullable(),
  category: z.string().trim().max(40).optional().default("general"),
});

export async function GET() {
  try {
    await ensureDatabaseReady();
    const db = getDb();
    const items = await db
      .select()
      .from(vocabItems)
      .orderBy(desc(vocabItems.createdAt));
    return NextResponse.json({ items });
  } catch (err) {
    console.error("Vocab GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch vocabulary items" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureDatabaseReady();
    const body = await request.json();
    const parsed = createVocabSchema.parse(body);

    const db = getDb();
    const [created] = await db
      .insert(vocabItems)
      .values({
        term: parsed.term,
        partOfSpeech: parsed.partOfSpeech,
        definition: parsed.definition,
        example: parsed.example,
        upgradeFrom: parsed.upgradeFrom ?? null,
        category: parsed.category,
      })
      .returning();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid vocabulary input", details: err.issues },
        { status: 400 }
      );
    }
    console.error("Vocab POST error:", err);
    return NextResponse.json(
      { error: "Failed to save vocabulary item" },
      { status: 500 }
    );
  }
}
