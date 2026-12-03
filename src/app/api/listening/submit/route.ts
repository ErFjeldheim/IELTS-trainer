import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureDatabaseReady, getDb } from "@/db";
import { practiceSessions } from "@/db/schema";
import {
  MIN_SUBTEST_BAND,
  rawScoreToListeningBand,
  TARGET_OVERALL_BAND,
} from "@/lib/ielts-scoring";

const submitSchema = z.object({
  exerciseId: z.string().min(1),
  section: z.string().min(1),
  title: z.string().min(1),
  durationSeconds: z.coerce.number().int().min(0).default(0),
  questions: z.array(
    z.object({
      id: z.string(),
      prompt: z.string(),
      acceptedAnswers: z.array(z.string()),
      explanation: z.string(),
      userAnswer: z.string().default(""),
    })
  ),
});

function normalizeAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:'"()]/g, "")
    .replace(/\s+/g, " ");
}

export async function POST(request: NextRequest) {
  try {
    const body = submitSchema.parse(await request.json());

    const results = body.questions.map((q) => {
      const normalizedUser = normalizeAnswer(q.userAnswer);
      const isCorrect =
        normalizedUser.length > 0 &&
        q.acceptedAnswers.some((ans) => normalizeAnswer(ans) === normalizedUser);

      return {
        id: q.id,
        prompt: q.prompt,
        userAnswer: q.userAnswer,
        correctAnswer: q.acceptedAnswers[0] ?? "",
        isCorrect,
        explanation: q.explanation,
      };
    });

    const correctCount = results.filter((r) => r.isCorrect).length;
    const totalCount = results.length;
    const overallBand = rawScoreToListeningBand(correctCount, totalCount);
    const accuracyPct =
      totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

    const feedback = {
      overallBand,
      correctCount,
      totalCount,
      accuracyPct,
      meetsFloor: overallBand >= MIN_SUBTEST_BAND,
      meetsTarget: overallBand >= TARGET_OVERALL_BAND,
      results,
    };

    await ensureDatabaseReady();
    const db = getDb();
    const [saved] = await db
      .insert(practiceSessions)
      .values({
        module: "listening",
        subType: body.section,
        title: body.title,
        prompt: `${body.section} (${totalCount} questions)`,
        userInput: `${correctCount}/${totalCount} correct (${accuracyPct}%)`,
        wordCount: totalCount,
        durationSeconds: body.durationSeconds,
        overallBand,
        criteriaScores: {
          "Listening Comprehension": overallBand,
        },
        feedback,
      })
      .returning();

    return NextResponse.json({
      sessionId: saved.id,
      result: feedback,
    });
  } catch (err) {
    console.error("Listening submit error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to grade listening test",
      },
      { status: 500 }
    );
  }
}
