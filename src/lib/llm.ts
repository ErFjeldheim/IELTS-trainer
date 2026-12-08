import OpenAI from "openai";
import { z } from "zod";

export type ProviderName = "groq" | "openrouter" | "gemini";
export type LlmTier = "generate" | "evaluate";

interface ProviderTarget {
  provider: ProviderName;
  baseURL: string;
  apiKey: string;
  model: string;
  reasoningEffort?: "low" | "medium" | "high";
  extraHeaders?: Record<string, string>;
}

const OPENROUTER_HEADERS = {
  "HTTP-Referer": "https://ielts.fjelldata.com",
  "X-Title": "IELTS Academic Trainer",
};

function getOpenRouterEvalModel(): string {
  return process.env.OPENROUTER_EVAL_MODEL?.trim() || "openai/gpt-6.2-sol";
}

function getOpenRouterEvalReasoningEffort(): "low" | "medium" | "high" | undefined {
  const model = getOpenRouterEvalModel();
  const configured = process.env.OPENROUTER_EVAL_REASONING_EFFORT?.trim().toLowerCase();
  if (configured === "low" || configured === "medium" || configured === "high") {
    return configured;
  }
  if (model.startsWith("openai/gpt-6")) {
    return "high";
  }
  return undefined;
}

function getOpenRouterAudioModel(): string {
  return (
    process.env.OPENROUTER_AUDIO_MODEL?.trim() || "google/gemini-4-hydrogen"
  );
}

function getOpenRouterAudioFallbackModels(): string[] {
  const configured = process.env.OPENROUTER_AUDIO_FALLBACK_MODEL?.trim();
  if (configured) {
    return [configured, "google/gemini-3.8-flash"];
  }
  return ["meta/muse-ember-1.1:free", "google/gemini-3.8-flash"];
}

function getOpenRouterGenModel(): string {
  return (
    process.env.OPENROUTER_MODEL?.trim() || "meta/muse-ember-1.1:free"
  );
}

function getOpenRouterGenReasoningEffort(): "low" | "medium" | "high" | undefined {
  const model = getOpenRouterGenModel();
  const configured = process.env.OPENROUTER_GEN_REASONING_EFFORT?.trim().toLowerCase();
  if (configured === "low" || configured === "medium" || configured === "high") {
    return configured;
  }
  if (model.includes("muse-ember")) {
    return "low";
  }
  return undefined;
}

export function getProviderChain(tier: LlmTier = "generate"): ProviderTarget[] {
  const preferred = (process.env.LLM_PROVIDER ?? "groq").toLowerCase() as ProviderName;
  const targets: ProviderTarget[] = [];

  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openrouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  const groqTargets: ProviderTarget[] = groqKey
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
          model:
            process.env.GROQ_FALLBACK_MODEL?.trim() || "openai/gpt-oss-120b",
        },
      ]
    : [];

  const openrouterEvalTargets: ProviderTarget[] = openrouterKey
    ? [
        {
          provider: "openrouter",
          baseURL: "https://openrouter.ai/api/v1",
          apiKey: openrouterKey,
          model: getOpenRouterEvalModel(),
          reasoningEffort: getOpenRouterEvalReasoningEffort(),
          extraHeaders: OPENROUTER_HEADERS,
        },
        {
          provider: "openrouter",
          baseURL: "https://openrouter.ai/api/v1",
          apiKey: openrouterKey,
          model: getOpenRouterAudioModel(),
          extraHeaders: OPENROUTER_HEADERS,
        },
        {
          provider: "openrouter",
          baseURL: "https://openrouter.ai/api/v1",
          apiKey: openrouterKey,
          model: "meta/muse-ember-1.1:free",
          reasoningEffort: "high",
          extraHeaders: OPENROUTER_HEADERS,
        },
      ]
    : [];

  const primaryOpenRouterGenModel = getOpenRouterGenModel();
  const openrouterPrimaryGenTarget: ProviderTarget | null = openrouterKey
    ? {
        provider: "openrouter",
        baseURL: "https://openrouter.ai/api/v1",
        apiKey: openrouterKey,
        model: primaryOpenRouterGenModel,
        reasoningEffort: getOpenRouterGenReasoningEffort(),
        extraHeaders: OPENROUTER_HEADERS,
      }
    : null;

  const openrouterPaidGenFallbackTarget: ProviderTarget | null =
    openrouterKey && primaryOpenRouterGenModel !== "meta/muse-ember"
      ? {
          provider: "openrouter",
          baseURL: "https://openrouter.ai/api/v1",
          apiKey: openrouterKey,
          model: "meta/muse-ember",
          reasoningEffort: "low",
          extraHeaders: OPENROUTER_HEADERS,
        }
      : null;

  const openrouterGenTargets: ProviderTarget[] = [
    ...(openrouterPrimaryGenTarget ? [openrouterPrimaryGenTarget] : []),
    ...(openrouterPaidGenFallbackTarget ? [openrouterPaidGenFallbackTarget] : []),
  ];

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

  // Smart hybrid routing:
  // - "evaluate": prioritize OpenRouter frontier examiner (GPT-6.2 Sol High -> Gemini 4 Hydrogen -> Muse Ember 1.1 free)
  //   with seamless fallback to free Groq if credits run out or OpenRouter errors.
  // - "generate": when the OpenRouter generator is a `:free` model (default: meta/muse-ember-1.1:free,
  //   AA Index 41, 547 tok/s, $0.00), use it first, fail over to free Groq if rate-limited,
  //   and only fall back to paid meta/muse-ember if both free tiers fail.
  if (tier === "evaluate" && openrouterKey) {
    targets.push(...openrouterEvalTargets, ...groqTargets, ...geminiTargets);
    return targets;
  }

  if (
    tier === "generate" &&
    openrouterPrimaryGenTarget &&
    primaryOpenRouterGenModel.endsWith(":free")
  ) {
    targets.push(
      openrouterPrimaryGenTarget,
      ...groqTargets,
      ...(openrouterPaidGenFallbackTarget ? [openrouterPaidGenFallbackTarget] : []),
      ...geminiTargets
    );
    return targets;
  }

  const buckets: Record<ProviderName, ProviderTarget[]> = {
    groq: groqTargets,
    openrouter: openrouterGenTargets,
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
  const genChain = getProviderChain("generate");
  const evalChain = getProviderChain("evaluate");
  const openrouterConfigured = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  const primaryEval = evalChain[0] ?? null;
  const primaryGen = genChain[0] ?? null;

  return {
    configured: Boolean(primaryEval || primaryGen),
    provider: primaryEval?.provider ?? null,
    model: primaryEval?.model ?? null,
    generatorProvider: primaryGen?.provider ?? null,
    generatorModel: primaryGen?.model ?? null,
    nativeAudioConfigured: openrouterConfigured,
    nativeAudioModel: openrouterConfigured ? getOpenRouterAudioModel() : null,
    whisperConfigured: Boolean(process.env.GROQ_API_KEY?.trim()),
    whisperModel:
      process.env.GROQ_WHISPER_MODEL?.trim() || "whisper-large-v3-turbo",
    fallbackCount: Math.max(0, evalChain.length - 1),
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
  tier?: LlmTier;
  temperature?: number;
  maxTokens?: number;
}): Promise<{ data: z.infer<T>; provider: ProviderName; model: string }> {
  const chain = getProviderChain(params.tier ?? "generate");
  if (chain.length === 0) {
    throw new Error(
      "No LLM API key is configured. Please set GROQ_API_KEY or OPENROUTER_API_KEY in environment variables."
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

      const requestBody: OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming =
        {
          model: target.model,
          max_tokens: target.reasoningEffort
            ? Math.max(params.maxTokens ?? 2600, 8192)
            : (params.maxTokens ?? 2600),
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: params.systemPrompt },
            { role: "user", content: params.userPrompt },
          ],
          ...(target.reasoningEffort
            ? { reasoning_effort: target.reasoningEffort }
            : { temperature: params.temperature ?? 0.25 }),
        };

      const completion = await client.chat.completions.create(requestBody);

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

export function detectOpenRouterAudioFormat(
  mimeType: string,
  fileName: string
): "webm" | "wav" | "mp3" | "ogg" | "m4a" {
  const lower = `${mimeType} ${fileName}`.toLowerCase();
  if (lower.includes("wav")) return "wav";
  if (lower.includes("mp3") || lower.includes("mpeg")) return "mp3";
  if (lower.includes("ogg")) return "ogg";
  if (lower.includes("mp4") || lower.includes("m4a") || lower.includes("aac")) {
    return "m4a";
  }
  return "webm";
}

/**
 * Sends raw recorded Speaking audio directly to an audio-capable OpenRouter
 * multimodal model (default: google/gemini-4-hydrogen -> meta/muse-ember-1.1:free
 * -> google/gemini-3.8-flash) so the examiner hears true pronunciation, word stress,
 * intonation, and hesitation rhythm.
 */
export async function generateStructuredJsonWithAudio<
  T extends z.ZodTypeAny,
>(params: {
  systemPrompt: string;
  userPrompt: string;
  audioBase64: string;
  audioFormat: "webm" | "wav" | "mp3" | "ogg" | "m4a";
  schema: T;
  temperature?: number;
  maxTokens?: number;
}): Promise<{ data: z.infer<T>; provider: ProviderName; model: string }> {
  const openrouterKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!openrouterKey) {
    throw new Error("OPENROUTER_API_KEY is not configured for native audio");
  }

  const audioModels = Array.from(
    new Set([getOpenRouterAudioModel(), ...getOpenRouterAudioFallbackModels()])
  );
  const errors: string[] = [];

  for (const model of audioModels) {
    try {
      const isMandatoryReasoning = model.includes("muse-ember");
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openrouterKey}`,
          "Content-Type": "application/json",
          ...OPENROUTER_HEADERS,
        },
        body: JSON.stringify({
          model,
          ...(isMandatoryReasoning
            ? {
                reasoning_effort: "medium",
                max_tokens: Math.max(params.maxTokens ?? 2600, 8192),
              }
            : {
                temperature: params.temperature ?? 0.25,
                max_tokens: params.maxTokens ?? 2600,
              }),
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: params.systemPrompt },
            {
              role: "user",
              content: [
                { type: "text", text: params.userPrompt },
                {
                  type: "input_audio",
                  input_audio: {
                    data: params.audioBase64,
                    format: params.audioFormat,
                  },
                },
              ],
            },
          ],
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        throw new Error(
          `HTTP ${res.status}: ${errBody.slice(0, 300)}`
        );
      }

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = json.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error("Empty response from OpenRouter multimodal model");
      }

      const parsedJson = JSON.parse(extractJsonObject(content));
      const validated = params.schema.parse(parsedJson);

      return {
        data: validated,
        provider: "openrouter",
        model,
      };
    } catch (err) {
      errors.push(
        `${model}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  throw new Error(
    `OpenRouter native audio models failed. Details: ${errors.join(" | ")}`
  );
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

  const model =
    process.env.GROQ_WHISPER_MODEL?.trim() || "whisper-large-v3-turbo";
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
