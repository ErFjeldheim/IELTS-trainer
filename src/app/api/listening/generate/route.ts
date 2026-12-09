import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateStructuredJson } from "@/lib/llm";

const reqSchema = z.object({
  sectionType: z
    .enum(["section1", "section3", "section4"])
    .optional()
    .default("section3"),
  topicHint: z.string().trim().max(120).optional(),
});

function normalizeListeningQuestion(raw: unknown): unknown {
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
  section: z.string(),
  title: z.string(),
  context: z.string(),
  turns: z
    .array(
      z.object({
        speaker: z.string(),
        role: z.enum(["female", "male", "lecturer"]),
        accent: z.enum(["gb", "au", "us"]).optional().default("gb"),
        text: z.string(),
      })
    )
    .min(4)
    .max(24),
  questions: z
    .array(
      z.preprocess(
        normalizeListeningQuestion,
        z.object({
          id: z.string(),
          type: z.enum(["mcq", "short"]),
          prompt: z.string(),
          options: z.array(z.string()).optional(),
          acceptedAnswers: z.array(z.string()).min(1),
          explanation: z.string(),
        })
      )
    )
    .min(4)
    .max(10),
});

export async function POST(request: NextRequest) {
  try {
    const body = reqSchema.parse(await request.json().catch(() => ({})));

    const style =
      body.sectionType === "section1"
        ? "Section 1: a realistic everyday administrative dialogue (e.g., booking student accommodation, library membership, clinic appointment, or course registration) between a female and male speaker with mixed accents (e.g., one 'au' and one 'gb' or 'us'). MUST include a spelled-out surname (spoken letter by letter like 'B-R-E-N-N-A-N'), a room/reference code, a price or fee with a self-correction distractor, and an exact date. Make at least 4 of the 6 questions 'short' form-completion fields."
        : body.sectionType === "section3"
          ? "Section 3: a natural dialogue between two university students (female + male, mixing accents like 'gb' and 'au' or 'us') planning an academic assignment, including realistic IELTS distractors and self-corrections (e.g., changing a number or date)."
          : "Section 4: a clear university mini-lecture by a single lecturer (role: 'lecturer', accent randomly chosen from 'gb', 'au', or 'us') with 5-6 spoken segments containing facts, figures, causes, and key terms.";

    const { data } = await generateStructuredJson({
      systemPrompt: `You write exam-authentic IELTS Listening scripts and comprehension questions.
Create ${style}
Keep the script concise and natural with 6 to 12 spoken turns total.
Create 6 questions in chronological order matching the audio (mix of "mcq" with 4 options and "short" 1-2 word/number/spelling answers).
EVERY question (both "mcq" and "short") MUST include a non-empty "acceptedAnswers" array of strings. For "mcq", acceptedAnswers MUST contain the exact matching option string. For "short" answers, include common acceptable variants in acceptedAnswers (e.g. ["15", "15 minutes", "fifteen"]).

Return ONLY valid JSON:
{
  "section": "Section 1 — Everyday Form Completion" (or Section 3 / Section 4),
  "title": "...",
  "context": "One sentence setting the scene.",
  "turns": [{ "speaker": "Anna", "role": "female", "accent": "au", "text": "..." }],
  "questions": [
    {
      "id": "lq1",
      "type": "short",
      "prompt": "...",
      "acceptedAnswers": ["..."],
      "explanation": "..."
    }
  ]
}`,
      userPrompt: `Generate an IELTS Listening ${body.sectionType} exercise${body.topicHint ? ` about "${body.topicHint}"` : " on an interesting university/science/society topic"}.`,
      schema: genSchema,
      temperature: 0.7,
      maxTokens: 3000,
    });

    return NextResponse.json({
      exercise: {
        id: `ai-ls-${Date.now()}`,
        ...data,
      },
    });
  } catch (err) {
    console.error("Listening generate error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate listening exercise",
      },
      { status: 500 }
    );
  }
}
