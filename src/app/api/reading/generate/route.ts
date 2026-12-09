import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateStructuredJson } from "@/lib/llm";

const reqSchema = z.object({
  topicHint: z.string().trim().max(120).optional(),
});

function normalizeReadingQuestion(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const obj = { ...(raw as Record<string, unknown>) };
  const candidate =
    obj.acceptedAnswers ??
    obj.correctAnswers ??
    obj.correctAnswer ??
    obj.answer;
  if (Array.isArray(candidate)) {
    obj.acceptedAnswers = candidate
      .map((v) => String(v ?? "").trim())
      .filter(Boolean);
  } else if (typeof candidate === "string" || typeof candidate === "number") {
    const str = String(candidate).trim();
    if (str) obj.acceptedAnswers = [str];
  }
  return obj;
}

const genSchema = z.object({
  title: z.string(),
  topic: z.string(),
  paragraphs: z
    .array(
      z.object({
        label: z.string(),
        text: z.string(),
      })
    )
    .min(3)
    .max(7),
  questions: z
    .array(
      z.preprocess(
        normalizeReadingQuestion,
        z.object({
          id: z.string(),
          type: z.enum(["tfng", "mcq", "short"]),
          prompt: z.string(),
          options: z.array(z.string()).optional(),
          acceptedAnswers: z.array(z.string()).min(1),
          explanation: z.string(),
        })
      )
    )
    .min(5)
    .max(10),
});

export async function POST(request: NextRequest) {
  try {
    const body = reqSchema.parse(await request.json().catch(() => ({})));

    const { data } = await generateStructuredJson({
      systemPrompt: `You create exam-authentic IELTS Academic Reading passages and questions.
Write 4-5 rich academic paragraphs labeled A, B, C, D (and optionally E), ~90-120 words each, with concrete researchers, dates, statistics, and nuanced academic claims.
Create 6-8 mixed questions:
- At least 3 "tfng" (options MUST be ["TRUE", "FALSE", "NOT GIVEN"], include at least one FALSE and one NOT GIVEN!)
- At least 2 "mcq" (4 options, exact matching answer in acceptedAnswers)
- At least 1 "short" (clear word limit like "NO MORE THAN TWO WORDS", with exact word(s) taken verbatim from the passage in acceptedAnswers)

Return ONLY valid JSON:
{
  "title": "...",
  "topic": "...",
  "paragraphs": [{ "label": "A", "text": "..." }],
  "questions": [
    {
      "id": "q1",
      "type": "tfng",
      "prompt": "...",
      "options": ["TRUE", "FALSE", "NOT GIVEN"],
      "acceptedAnswers": ["FALSE"],
      "explanation": "Quote the exact paragraph evidence."
    }
  ]
}`,
      userPrompt: `Generate an IELTS Academic Reading passage${body.topicHint ? ` about "${body.topicHint}"` : " on an academic subject such as marine biology, archaeology, behavioral economics, renewable engineering, linguistics, or architecture"}.`,
      schema: genSchema,
      temperature: 0.65,
      maxTokens: 3200,
    });

    return NextResponse.json({
      passage: {
        id: `ai-rd-${Date.now()}`,
        recommendedMinutes: 15,
        ...data,
      },
    });
  } catch (err) {
    console.error("Reading generate error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate reading passage",
      },
      { status: 500 }
    );
  }
}
