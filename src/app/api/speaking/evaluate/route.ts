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
import {
  detectOpenRouterAudioFormat,
  generateStructuredJson,
  generateStructuredJsonWithAudio,
  transcribeAudioWithGroq,
  type ProviderName,
} from "@/lib/llm";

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
    let audioBase64: string | null = null;
    let audioFormat: "webm" | "wav" | "mp3" | "ogg" | "m4a" = "webm";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      part = String(formData.get("part") ?? "part2");
      title = String(formData.get("title") ?? "Speaking Practice");
      promptText = String(formData.get("prompt") ?? "");
      durationSeconds = Number(formData.get("durationSeconds") ?? 0) || 0;
      const manualTranscript = String(formData.get("transcript") ?? "").trim();
      const audio = formData.get("audio");

      if (audio instanceof File && audio.size > 0) {
        // Capture raw bytes for native multimodal pronunciation evaluation
        const arrayBuf = await audio.arrayBuffer();
        audioBase64 = Buffer.from(arrayBuf).toString("base64");
        audioFormat = detectOpenRouterAudioFormat(audio.type, audio.name);

        const transcribed = await transcribeAudioWithGroq(
          new File([arrayBuf], audio.name || "speaking.webm", {
            type: audio.type || "audio/webm",
          })
        );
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

    const buildSystemPrompt = (hasNativeAudio: boolean) => `You are a certified, strict IELTS Speaking Examiner evaluating a candidate preparing for IELTS Academic (target Band ${TARGET_OVERALL_BAND}, strict floor Band ${MIN_SUBTEST_BAND}).
Evaluate the candidate's response on all 4 official IELTS Speaking criteria (0.0 to 9.0 in 0.5 increments):
1. fluencyCoherence (length of response, logical linking, hesitation/fillers, speech rate, self-corrections)
2. lexicalResource (idiomaticity, collocations, paraphrasing, precision)
3. grammaticalRange (sentence variety, tense consistency, error frequency)
4. pronunciationDelivery (${
      hasNativeAudio
        ? "LISTEN DIRECTLY to the attached audio recording! Grade authentic Pronunciation: phoneme clarity, word stress, sentence intonation/rhythm, connected speech, and intelligibility. Mention specific words or intonation patterns you heard in the audio."
        : "Note honestly in your comment that this is estimated from transcript clarity, pacing/WPM, filler frequency, and phrasing patterns—give actionable delivery tips."
    })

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

VERBATIM TRANSCRIPT (reference alongside audio):
"""
${transcript}
"""`;

    let data: z.infer<typeof speakingEvalSchema>;
    let provider: ProviderName;
    let model: string;
    let nativeAudioGraded = false;

    // Prefer native-audio multimodal evaluation on OpenRouter when raw audio is available
    if (audioBase64 && process.env.OPENROUTER_API_KEY?.trim()) {
      try {
        const audioRes = await generateStructuredJsonWithAudio({
          systemPrompt: buildSystemPrompt(true),
          userPrompt,
          audioBase64,
          audioFormat,
          schema: speakingEvalSchema,
          temperature: 0.25,
          maxTokens: 2600,
        });
        data = audioRes.data;
        provider = audioRes.provider;
        model = audioRes.model;
        nativeAudioGraded = true;
      } catch (audioErr) {
        console.warn(
          "Native audio OpenRouter evaluation failed, falling back to transcript evaluation:",
          audioErr instanceof Error ? audioErr.message : audioErr
        );
        const fallback = await generateStructuredJson({
          systemPrompt: buildSystemPrompt(false),
          userPrompt,
          schema: speakingEvalSchema,
          tier: "evaluate",
          temperature: 0.25,
          maxTokens: 2600,
        });
        data = fallback.data;
        provider = fallback.provider;
        model = fallback.model;
      }
    } else {
      const textRes = await generateStructuredJson({
        systemPrompt: buildSystemPrompt(false),
        userPrompt,
        schema: speakingEvalSchema,
        tier: "evaluate",
        temperature: 0.25,
        maxTokens: 2600,
      });
      data = textRes.data;
      provider = textRes.provider;
      model = textRes.model;
    }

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
      nativeAudioGraded,
      criteria: {
        fluencyCoherence: {
          band: fc,
          comment: data.criteria.fluencyCoherence.comment,
        },
        lexicalResource: {
          band: lr,
          comment: data.criteria.lexicalResource.comment,
        },
        grammaticalRange: {
          band: gr,
          comment: data.criteria.grammaticalRange.comment,
        },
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
