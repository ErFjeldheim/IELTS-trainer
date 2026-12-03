import { createHash } from "crypto";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

export type TtsAccent = "gb" | "au" | "us";

export interface TtsTurn {
  speaker: string;
  role: "female" | "male" | "lecturer";
  accent?: TtsAccent;
  text: string;
}

const VOICE_MAP: Record<TtsAccent, Record<TtsTurn["role"], string>> = {
  gb: {
    female: "en-GB-SoniaNeural",
    male: "en-GB-RyanNeural",
    lecturer: "en-GB-ThomasNeural",
  },
  au: {
    female: "en-AU-NatashaNeural",
    male: "en-AU-WilliamNeural",
    lecturer: "en-AU-WilliamNeural",
  },
  us: {
    female: "en-US-JennyNeural",
    male: "en-US-GuyNeural",
    lecturer: "en-US-ChristopherNeural",
  },
};

export function resolveTtsVoice(
  role: TtsTurn["role"],
  accent: TtsAccent = "gb"
): string {
  return VOICE_MAP[accent]?.[role] ?? VOICE_MAP.gb.lecturer;
}

// AUDIO_24KHZ_48KBITRATE_MONO_MP3 is constant 48 kbps = 6,000 bytes/second
export const MP3_BYTES_PER_SECOND = 6000;

interface CachedAudio {
  audio: Buffer;
  turnDurations: number[];
  createdAt: number;
}

const MAX_CACHE_ENTRIES = 40;
const globalForTts = globalThis as unknown as {
  ttsCache?: Map<string, CachedAudio>;
};

function getCache(): Map<string, CachedAudio> {
  if (!globalForTts.ttsCache) {
    globalForTts.ttsCache = new Map();
  }
  return globalForTts.ttsCache;
}

export function sanitizeTextForTts(text: string): string {
  return text
    .replace(/&/g, " and ")
    .replace(/[<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function estimateMp3DurationSeconds(byteLength: number): number {
  if (byteLength <= 0) return 0;
  return Number((byteLength / MP3_BYTES_PER_SECOND).toFixed(2));
}

async function synthesizeSingleTurn(turn: TtsTurn): Promise<Buffer> {
  const voice = resolveTtsVoice(turn.role, turn.accent ?? "gb");
  const cleanText = sanitizeTextForTts(turn.text);
  if (!cleanText) return Buffer.alloc(0);

  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(
      voice,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );
    const { audioStream } = tts.toStream(cleanText);
    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  } finally {
    try {
      tts.close();
    } catch {
      // ignore close errors
    }
  }
}

export async function synthesizeTurnsToMp3(turns: TtsTurn[]): Promise<{
  audio: Buffer;
  turnDurations: number[];
  cached: boolean;
}> {
  const cacheKey = createHash("sha256")
    .update(JSON.stringify(turns))
    .digest("hex");

  const cache = getCache();
  const hit = cache.get(cacheKey);
  if (hit) {
    return {
      audio: hit.audio,
      turnDurations: hit.turnDurations,
      cached: true,
    };
  }

  const buffers = await Promise.all(turns.map((t) => synthesizeSingleTurn(t)));
  const turnDurations = buffers.map((b) => estimateMp3DurationSeconds(b.length));
  const audio = Buffer.concat(buffers);

  if (audio.length === 0) {
    throw new Error("TTS service returned empty audio");
  }

  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(cacheKey, {
    audio,
    turnDurations,
    createdAt: Date.now(),
  });

  return { audio, turnDurations, cached: false };
}
