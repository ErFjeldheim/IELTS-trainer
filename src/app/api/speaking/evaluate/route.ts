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
import { generateStructuredJson, transcribeAudioWithGroq } from "@/lib/llm";

const speakingEvalSchema = z.object({
  criteria: z.object({
    fluencyCoherence: z.object({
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
    pronunciationDelivery: z.object({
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
  naturalUpgrades: z
    .array(
      z.object({
        basic: z.string(),
        naturalBand7: z.string(),
        example: z.string(),
      })
    )
    .max(6)
    .default([]),
  modelAnswer: z.string(),
});

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    let part = "part2";
    let title = "Speaking Practice";
    let promptText = "";
    let transcript = "";
    let durationSeconds = 0;
    let whisperModel: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      part = String(formData.get("part") ?? "part2");
      title = String(formData.get("title") ?? "Speaking Practice");
      promptText = String(formData.get("prompt") ?? "");
      durationSeconds = Number(formData.get("durationSeconds") ?? 0) || 0;
      const manualTranscript = String(formData.get("transcript") ?? "").trim();
      const audio = formData.get("audio");

      if (audio instanceof File && audio.size > 0) {
        const transcribed = await transcribeAudioWithGroq(audio);
        transcript = transcribed.text;
        whisperModel = transcribed.model;
      } else if (manualTranscript) {
        transcript = manualTranscript;
      } else {
        return NextResponse.json(
          { error: "Please record audio or enter a transcript." },
          { status: 400 }
        );
      }
    } else {
      const body = await request.json();
      part = String(body.part ?? "part2");
      title = String(body.title ?? "Speaking Practice");
      promptText = String(body.prompt ?? "");
      transcript = String(body.transcript ?? "").trim();
      durationSeconds = Number(body.durationSeconds ?? 0) || 0;
    }

    const words = countWords(transcript);
    if (words < 8) {
      return NextResponse.json(
        {
          error:
            "Transcript is too short to evaluate (under 8 words). Try recording again closer to your microphone.",
          transcript,
        },
        { status: 400 }
      );
    }

    const wpm =
      durationSeconds >= 5 ? Math.round((words / durationSeconds) * 60) : null;

    const systemPrompt = `You are a certified, strict IELTS Speaking Examiner evaluating a candidate preparing for IELTS Academic (target Band ${TARGET_OVERALL_BAND}, strict floor Band ${MIN_SUBTEST_BAND}).
Evaluate the candidate's spoken transcript on all 4 official IELTS Speaking criteria (0.0 to 9.0 in 0.5 increments):
1. fluencyCoherence (length of response, logical linking, hesitation/fillers, speech rate)
2. lexicalResource (idiomaticity, collocations, paraphrasing, precision)
3. grammaticalRange (sentence variety, tense consistency, error frequency)
4. pronunciationDelivery (note honestly in your comment that this is estimated from transcript clarity, pacing/WPM, filler frequency, and likely stress/chunking patterns—give actionable delivery tips!)

Be realistic and never inflate scores. For Part 2, a response under 120 words or under 60 seconds should be penalized on Fluency & Coherence.

Return ONLY valid JSON:
{
  "criteria": {
    "fluencyCoherence": { "band": 6.5, "comment": "..." },
    "lexicalResource": { "band": 6.0, "comment": "..." },
    "grammaticalRange": { "band": 6.0, "comment": "..." },
    "pronunciationDelivery": { "band": 6.5, "comment": "..." }
  },
  "examinerSummary": "2-3 concise sentences summarizing performance vs Band 6.5 target and 5.5 floor.",
  "strengths": ["...", "..."],
  "priorityImprovements": ["Highest-leverage tip #1", "..."],
  "corrections": [
    { "original": "spoken error from transcript", "improved": "natural corrected version", "reason": "brief reason" }
  ],
  "naturalUpgrades": [
    { "basic": "simple expression", "naturalBand7": "natural Band 7+ spoken phrase", "example": "short spoken sentence" }
  ],
  "modelAnswer": "A natural, spoken-style Band 7.0-7.5 model response (not overly stiff essay English)."
}`;

    const userPrompt = `SPEAKING PART: ${part.toUpperCase()}
QUESTIONS / CUE CARD:
${promptText}

SPEAKING METRICS:
- Word count: ${words} words
- Duration: ${durationSeconds > 0 ? `${durationSeconds} seconds` : "not recorded"}
- Estimated speaking pace: ${wpm ? `${wpm} words/minute (typical fluent range: 120-160 WPM)` : "N/A"}

VERBATIM TRANSCRIPT:
"""
${transcript}
"""`;

    const { data, provider, model } = await generateStructuredJson({
      systemPrompt,
      userPrompt,
      schema: speakingEvalSchema,
      temperature: 0.25,
      maxTokens: 2600,
    });

    const fc = roundIeltsBand(data.criteria.fluencyCoherence.band);
    const lr = roundIeltsBand(data.criteria.lexicalResource.band);
    const gr = roundIeltsBand(data.criteria.grammaticalRange.band);
    const pr = roundIeltsBand(data.criteria.pronunciationDelivery.band);
    const overallBand = roundIeltsBand((fc + lr + gr + pr) / 4);

    const criteriaScores = {
      "Fluency & Coherence": fc,
      "Lexical Resource": lr,
      "Grammatical Range": gr,
      "Pronunciation & Delivery": pr,
    };

    const evaluation = {
      overallBand,
      transcript,
      wordCount: words,
      durationSeconds,
      wpm,
      meetsFloor: overallBand >= MIN_SUBTEST_BAND,
      meetsTarget: overallBand >= TARGET_OVERALL_BAND,
      provider,
      model,
      whisperModel,
      criteria: {
        fluencyCoherence: { band: fc, comment: data.criteria.fluencyCoherence.comment },
        lexicalResource: { band: lr, comment: data.criteria.lexicalResource.comment },
        grammaticalRange: { band: gr, comment: data.criteria.grammaticalRange.comment },
        pronunciationDelivery: {
          band: pr,
          comment: data.criteria.pronunciationDelivery.comment,
        },
      },
      examinerSummary: data.examinerSummary,
      strengths: data.strengths,
      priorityImprovements: data.priorityImprovements,
      corrections: data.corrections,
      naturalUpgrades: data.naturalUpgrades,
      modelAnswer: data.modelAnswer,
    };

    await ensureDatabaseReady();
    const db = getDb();
    const [saved] = await db
      .insert(practiceSessions)
      .values({
        module: "speaking",
        subType: part,
        title,
        prompt: promptText,
        userInput: transcript,
        wordCount: words,
        durationSeconds,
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
    console.error("Speaking evaluate error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to evaluate speaking response",
      },
      { status: 500 }
    );
  }
}
