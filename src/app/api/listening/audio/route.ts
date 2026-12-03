import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { synthesizeTurnsToMp3 } from "@/lib/tts";

export const dynamic = "force-dynamic";

const audioReqSchema = z.object({
  turns: z
    .array(
      z.object({
        speaker: z.string().trim().min(1).max(80),
        role: z.enum(["female", "male", "lecturer"]),
        accent: z.enum(["gb", "au", "us"]).optional(),
        text: z.string().trim().min(1).max(1500),
      })
    )
    .min(1)
    .max(15),
});

export async function POST(request: NextRequest) {
  try {
    const body = audioReqSchema.parse(await request.json());
    const { audio, turnDurations, cached } = await synthesizeTurnsToMp3(
      body.turns
    );

    return new NextResponse(new Uint8Array(audio), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(audio.length),
        "X-Turn-Durations": JSON.stringify(turnDurations),
        "X-Audio-Cache": cached ? "HIT" : "MISS",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid audio request payload" },
        { status: 400 }
      );
    }
    console.error("Listening audio TTS error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Audio synthesis failed: ${err.message}`
            : "Audio synthesis failed",
      },
      { status: 500 }
    );
  }
}
