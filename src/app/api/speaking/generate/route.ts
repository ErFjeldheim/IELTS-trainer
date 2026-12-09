import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateStructuredJson } from "@/lib/llm";

const reqSchema = z.object({
  part: z.enum(["part1", "part2", "part3"]),
  topicHint: z.string().trim().max(120).optional(),
});

const genSchema = z.object({
  topic: z.string(),
  title: z.string(),
  instructions: z.string(),
  questions: z.array(z.string()).min(2).max(8),
  band65Tips: z.array(z.string()).min(1).max(6),
});

export async function POST(request: NextRequest) {
  try {
    const body = reqSchema.parse(await request.json());

    const partGuidance =
      body.part === "part1"
        ? "4 everyday Part 1 interview questions on one familiar theme."
        : body.part === "part2"
          ? "1 Part 2 cue card: first item in questions array is the main prompt ('Describe a...'), followed by 4 bullet-point prompts starting with '• '."
          : "3-4 abstract, analytical Part 3 follow-up questions about societal trends, causes, and future implications.";

    const { data } = await generateStructuredJson({
      systemPrompt: `You create authentic IELTS Speaking prompts.
Return ONLY valid JSON:
{
  "topic": "Short theme",
  "title": "Part X: Concise Title",
  "instructions": "Brief candidate instructions",
  "questions": ["..."],
  "band65Tips": ["Practical tip 1", "Practical tip 2"]
}`,
      userPrompt: `Create an IELTS Speaking ${body.part.toUpperCase()} set: ${partGuidance}${body.topicHint ? ` Topic focus: ${body.topicHint}.` : ""}`,
      schema: genSchema,
      temperature: 0.75,
    });

    return NextResponse.json({
      prompt: {
        id: `ai-sp-${Date.now()}`,
        part: body.part,
        prepSeconds: body.part === "part2" ? 60 : 15,
        speakSeconds: body.part === "part1" ? 90 : 120,
        ...data,
      },
    });
  } catch (err) {
    console.error("Speaking generate error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to generate speaking topic",
      },
      { status: 500 }
    );
  }
}
