import OpenAI from "openai";
import { z } from "zod";

export type ProviderName = "groq" | "openrouter" | "gemini";

interface ProviderTarget {
  provider: ProviderName;
  baseURL: string;
  apiKey: string;
  model: string;
  extraHeaders?: Record<string, string>;
}

function getProviderChain(): ProviderTarget[] {
  const preferred = (process.env.LLM_PROVIDER ?? "groq").toLowerCase() as ProviderName;
  const targets: ProviderTarget[] = [];

  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openrouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  const groqPrimary: ProviderTarget[] = groqKey
    ? [
        {
          provider: "groq",
          baseURL: "https://api.groq.com/openai/v1",
          apiKey: groqKey,
          model: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile",
        },
        {
          provider: "groq",
          baseURL: "https://api.groq.com/openai/v1",
          apiKey: groqKey,
          model: process.env.GROQ_FALLBACK_MODEL?.trim() || "openai/gpt-oss-120b",
        },
      ]
    : [];

  const openrouterTargets: ProviderTarget[] = openrouterKey
    ? [
        {
          provider: "openrouter",
          baseURL: "https://openrouter.ai/api/v1",
          apiKey: openrouterKey,
          model:
            process.env.OPENROUTER_MODEL?.trim() ||
            "meta-llama/llama-3.3-70b-instruct:free",
          extraHeaders: {
            "HTTP-Referer": "https://ielts.fjelldata.com",
            "X-Title": "IELTS Academic Trainer",
          },
        },
      ]
    : [];

  const geminiTargets: ProviderTarget[] = geminiKey
    ? [
        {
          provider: "gemini",
          baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
          apiKey: geminiKey,
          model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
        },
      ]
    : [];

  const buckets: Record<ProviderName, ProviderTarget[]> = {
    groq: groqPrimary,
    openrouter: openrouterTargets,
    gemini: geminiTargets,
  };

  const order: ProviderName[] = [
    preferred,
    ...(["groq", "openrouter", "gemini"] as ProviderName[]).filter(
      (p) => p !== preferred
    ),
  ];

  for (const name of order) {
    targets.push(...(buckets[name] ?? []));
  }

  return targets;
}

export function getLlmStatus() {
  const chain = getProviderChain();
  const primary = chain[0] ?? null;
  return {
    configured: Boolean(primary),
    provider: primary?.provider ?? null,
    model: primary?.model ?? null,
    whisperConfigured: Boolean(process.env.GROQ_API_KEY?.trim()),
    whisperModel: process.env.GROQ_WHISPER_MODEL?.trim() || "whisper-large-v3-turbo",
    fallbackCount: Math.max(0, chain.length - 1),
  };
}

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export async function generateStructuredJson<T extends z.ZodTypeAny>(params: {
  systemPrompt: string;
  userPrompt: string;
  schema: T;
  temperature?: number;
  maxTokens?: number;
}): Promise<{ data: z.infer<T>; provider: ProviderName; model: string }> {
  const chain = getProviderChain();
  if (chain.length === 0) {
    throw new Error(
      "No LLM API key is configured. Please set GROQ_API_KEY (or OPENROUTER_API_KEY / GEMINI_API_KEY) in environment variables."
    );
  }

  const errors: string[] = [];

  for (const target of chain) {
    try {
      const client = new OpenAI({
        apiKey: target.apiKey,
        baseURL: target.baseURL,
        defaultHeaders: target.extraHeaders,
      });

      const completion = await client.chat.completions.create({
        model: target.model,
        temperature: params.temperature ?? 0.25,
        max_tokens: params.maxTokens ?? 2600,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: params.systemPrompt },
          { role: "user", content: params.userPrompt },
        ],
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) {
        throw new Error("Empty response from model");
      }

      const parsedJson = JSON.parse(extractJsonObject(content));
      const validated = params.schema.parse(parsedJson);

      return {
        data: validated,
        provider: target.provider,
        model: target.model,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`${target.provider}/${target.model}: ${message}`);
    }
  }

  throw new Error(`All LLM providers failed. Details: ${errors.join(" | ")}`);
}

export async function transcribeAudioWithGroq(file: File): Promise<{
  text: string;
  model: string;
}> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) {
    throw new Error(
      "GROQ_API_KEY is required for Whisper audio transcription. You can also type or paste your transcript manually."
    );
  }

  const model = process.env.GROQ_WHISPER_MODEL?.trim() || "whisper-large-v3-turbo";
  const client = new OpenAI({
    apiKey: groqKey,
    baseURL: "https://api.groq.com/openai/v1",
  });

  const transcription = await client.audio.transcriptions.create({
    file,
    model,
    language: "en",
    response_format: "json",
    prompt:
      "Transcribe the IELTS Speaking candidate verbatim in English, including hesitation fillers like um, uh, and self-corrections.",
  });

  return {
    text: transcription.text.trim(),
    model,
  };
}
