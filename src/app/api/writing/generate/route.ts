import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateStructuredJson } from "@/lib/llm";

const reqSchema = z.object({
  taskType: z.enum(["task1", "task2"]),
  topicHint: z.string().trim().max(120).optional(),
});

const task1GenSchema = z.object({
  title: z.string(),
  category: z.string(),
  prompt: z.string(),
  tips: z.array(z.string()).min(2).max(4),
  chartData: z.object({
    chartType: z.enum(["bar", "table", "line", "pie"]),
    unit: z.string(),
    categories: z.array(z.string()).min(3).max(6),
    series: z
      .array(
        z.object({
          name: z.string(),
          values: z.array(z.coerce.number()),
        })
      )
      .min(2)
      .max(4),
  }),
});

const task2GenSchema = z.object({
  title: z.string(),
  category: z.string(),
  prompt: z.string(),
  tips: z.array(z.string()).min(2).max(4),
});

export async function POST(request: NextRequest) {
  try {
    const body = reqSchema.parse(await request.json());

    if (body.taskType === "task1") {
      const { data } = await generateStructuredJson({
        systemPrompt: `You create realistic, exam-authentic IELTS Academic Writing Task 1 prompts with clean numerical chart/table data.
Return ONLY valid JSON:
{
  "title": "Short title",
  "category": "Line Graph / Pie Chart / Bar Chart / Table Comparison",
  "prompt": "Official IELTS style Task 1 prompt ending with: Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
  "tips": ["Tip 1", "Tip 2", "Tip 3"],
  "chartData": {
    "chartType": "line" or "pie" or "bar" or "table",
    "unit": "%" or "thousands" or "hours/week",
    "categories": ["Cat1", "Cat2", "Cat3", "Cat4"],
    "series": [
      { "name": "2015", "values": [12, 34, 45, 22] },
      { "name": "2024", "values": [28, 41, 31, 39] }
    ]
  }
}
For "line" charts, categories MUST be chronological years (e.g. ["2005","2010","2015","2020","2025"]) and series are the lines compared. For "pie" charts, each series' values MUST sum to 100 (%). Ensure every series has the EXACT same number of values as categories.`,
        userPrompt: `Generate a fresh IELTS Academic Writing Task 1 prompt${body.topicHint ? ` related to "${body.topicHint}"` : " on an academic topic like demographics, energy, education, transport, health, or technology"}.`,
        schema: task1GenSchema,
        temperature: 0.7,
      });

      return NextResponse.json({
        prompt: {
          id: `ai-t1-${Date.now()}`,
          taskType: "task1" as const,
          minWords: 150,
          recommendedMinutes: 20,
          ...data,
        },
      });
    }

    const { data } = await generateStructuredJson({
      systemPrompt: `You create realistic, exam-authentic IELTS Academic Writing Task 2 prompts.
Return ONLY valid JSON:
{
  "title": "Short title",
  "category": "Opinion / Discussion / Problem & Solution / Advantages & Disadvantages / Two-Part",
  "prompt": "Official IELTS Academic Task 2 prompt (2-3 sentences).",
  "tips": ["Tip 1", "Tip 2", "Tip 3"]
}`,
      userPrompt: `Generate a fresh IELTS Academic Writing Task 2 essay prompt${body.topicHint ? ` on "${body.topicHint}"` : " covering a classic IELTS theme (education, environment, urban life, technology, public health, science, or globalization)"}.`,
      schema: task2GenSchema,
      temperature: 0.7,
    });

    return NextResponse.json({
      prompt: {
        id: `ai-t2-${Date.now()}`,
        taskType: "task2" as const,
        minWords: 250,
        recommendedMinutes: 40,
        ...data,
      },
    });
  } catch (err) {
    console.error("Writing generate error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to generate prompt",
      },
      { status: 500 }
    );
  }
}
