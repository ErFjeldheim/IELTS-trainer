import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureDatabaseReady, getDb } from "@/db";
import { practiceSessions } from "@/db/schema";
import {
  countWords,
  MIN_SUBTEST_BAND,
  roundIeltsBand,
  TARGET_OVERALL_BAND,
} from "@/lib/ielts-scoring";
import { generateStructuredJson } from "@/lib/llm";

const requestSchema = z.object({
  taskType: z.enum(["task1", "task2"]),
  title: z.string().trim().min(1).max(200),
  prompt: z.string().trim().min(10).max(2500),
  chartSummary: z.string().trim().max(2500).optional(),
  essay: z.string().trim().min(20, "Please write at least 20 characters before submitting.").max(12000),
  durationSeconds: z.coerce.number().int().min(0).max(7200).optional().default(0),
});

const llmResponseSchema = z.object({
  criteria: z.object({
    taskAchievement: z.object({
      band: z.coerce.number().min(0).max(9),
      comment: z.string(),
    }),
    coherenceCohesion: z.object({
      band: z.coerce.number().min(0).max(9),
      comment: z.string(),
    }),
    lexicalResource: z.object({
      band: z.coerce.number().min(0).max(9),
      comment: z.string(),
    }),
    grammaticalRange: z.object({
      band: z.coerce.number().min(0).max(9),
      comment: z.string(),
    }),
  }),
  examinerSummary: z.string(),
  strengths: z.array(z.string()).min(1).max(6),
  priorityImprovements: z.array(z.string()).min(1).max(6),
  corrections: z
    .array(
      z.object({
        original: z.string(),
        improved: z.string(),
        reason: z.string(),
      })
    )
    .max(8)
    .default([]),
  vocabUpgrades: z
    .array(
      z.object({
        basic: z.string(),
        academic: z.string(),
        example: z.string(),
      })
    )
    .max(6)
    .default([]),
  band7Rewrite: z.string(),
});

export async function POST(request: NextRequest) {
  try {
    const body = requestSchema.parse(await request.json());
    const words = countWords(body.essay);
    const minWords = body.taskType === "task1" ? 150 : 250;

    const systemPrompt = `You are a certified, strict IELTS Academic Writing Examiner.
Evaluate the candidate's ${body.taskType === "task1" ? "Academic Task 1 report" : "Academic Task 2 essay"} using the official public IELTS Writing Band Descriptors (Band 0.0 to 9.0 in 0.5 increments).

Calibration rules:
- Do NOT inflate scores. Be honest and realistic—a typical decent student essay with clear ideas but noticeable grammar/collocation slips is Band 6.0–6.5, NOT 7.5.
- If the essay is significantly under the word minimum (${minWords} words; candidate wrote ${words} words), penalize Task Achievement/Response appropriately.
- For Academic Task 1: check for a clear Overview paragraph, accurate data reporting, key comparisons, and absence of unsupported speculation.
- For Academic Task 2: check for a clear position throughout, logical paragraphing, developed arguments with examples, and academic register.
- Tailor your advice to a candidate targeting Band ${TARGET_OVERALL_BAND} overall with a strict minimum of Band ${MIN_SUBTEST_BAND} on every sub-test.

Return ONLY valid JSON matching this exact schema:
{
  "criteria": {
    "taskAchievement": { "band": 6.5, "comment": "..." },
    "coherenceCohesion": { "band": 6.5, "comment": "..." },
    "lexicalResource": { "band": 6.0, "comment": "..." },
    "grammaticalRange": { "band": 6.0, "comment": "..." }
  },
  "examinerSummary": "2-3 concise sentences explaining the overall band and distance to 6.5 / safety above 5.5",
  "strengths": ["...", "..."],
  "priorityImprovements": ["Highest-leverage fix #1 to jump +0.5 band", "..."],
  "corrections": [
    { "original": "exact snippet from essay", "improved": "Band 7+ corrected version", "reason": "brief grammar/clarity explanation" }
  ],
  "vocabUpgrades": [
    { "basic": "simple word/phrase used or implied", "academic": "Band 7+ academic collocation", "example": "short example sentence in this topic" }
  ],
  "band7Rewrite": "A polished Band 7.0-7.5 rewrite of the weakest paragraph (or overview + body) so the student sees the target standard."
}`;

    const userPrompt = `TASK TYPE: IELTS Academic Writing ${body.taskType === "task1" ? "Task 1" : "Task 2"}
PROMPT: ${body.prompt}
${body.chartSummary ? `DATA TABLE / CHART VALUES:\n${body.chartSummary}\n` : ""}
WORD COUNT: ${words} words (minimum ${minWords})
CANDIDATE RESPONSE:
"""
${body.essay}
"""`;

    const { data, provider, model } = await generateStructuredJson({
      systemPrompt,
      userPrompt,
      schema: llmResponseSchema,
      tier: "evaluate",
      temperature: 0.2,
      maxTokens: 2800,
    });

    const ta = roundIeltsBand(data.criteria.taskAchievement.band);
    const cc = roundIeltsBand(data.criteria.coherenceCohesion.band);
    const lr = roundIeltsBand(data.criteria.lexicalResource.band);
    const gr = roundIeltsBand(data.criteria.grammaticalRange.band);
    const overallBand = roundIeltsBand((ta + cc + lr + gr) / 4);

    const criteriaScores = {
      "Task Achievement": ta,
      "Coherence & Cohesion": cc,
      "Lexical Resource": lr,
      "Grammatical Range": gr,
    };

    const evaluation = {
      overallBand,
      wordCount: words,
      minWords,
      meetsFloor: overallBand >= MIN_SUBTEST_BAND,
      meetsTarget: overallBand >= TARGET_OVERALL_BAND,
      provider,
      model,
      criteria: {
        taskAchievement: { band: ta, comment: data.criteria.taskAchievement.comment },
        coherenceCohesion: { band: cc, comment: data.criteria.coherenceCohesion.comment },
        lexicalResource: { band: lr, comment: data.criteria.lexicalResource.comment },
        grammaticalRange: { band: gr, comment: data.criteria.grammaticalRange.comment },
      },
      examinerSummary: data.examinerSummary,
      strengths: data.strengths,
      priorityImprovements: data.priorityImprovements,
      corrections: data.corrections,
      vocabUpgrades: data.vocabUpgrades,
      band7Rewrite: data.band7Rewrite,
    };

    await ensureDatabaseReady();
    const db = getDb();
    const [saved] = await db
      .insert(practiceSessions)
      .values({
        module: "writing",
        subType: body.taskType,
        title: body.title,
        prompt: body.prompt,
        userInput: body.essay,
        wordCount: words,
        durationSeconds: body.durationSeconds,
        overallBand,
        criteriaScores,
        feedback: evaluation,
      })
      .returning();

    return NextResponse.json({
      sessionId: saved.id,
      evaluation,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Invalid writing submission" },
        { status: 400 }
      );
    }
    console.error("Writing evaluate error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to evaluate writing submission",
      },
      { status: 500 }
    );
  }
}
