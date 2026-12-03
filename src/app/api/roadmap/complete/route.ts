import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { ensureDatabaseReady, getDb } from "@/db";
import { roadmapProgress } from "@/db/schema";
import { getNextRoadmapStep, getRoadmapStepById } from "@/lib/roadmap";

const completeSchema = z.object({
  stepId: z.string().min(1),
  completed: z.boolean().optional().default(true),
  sessionId: z.coerce.number().int().positive().optional().nullable(),
  bandScore: z.coerce.number().min(0).max(9).optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    const body = completeSchema.parse(await request.json());
    const step = getRoadmapStepById(body.stepId);
    if (!step) {
      return NextResponse.json(
        { error: "Unknown roadmap step ID" },
        { status: 400 }
      );
    }

    await ensureDatabaseReady();
    const db = getDb();

    if (body.completed) {
      await db
        .insert(roadmapProgress)
        .values({
          stepId: body.stepId,
          completed: true,
          sessionId: body.sessionId ?? null,
          bandScore: body.bandScore ?? null,
          completedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: roadmapProgress.stepId,
          set: {
            completed: true,
            sessionId: body.sessionId ?? null,
            bandScore: body.bandScore ?? null,
            completedAt: new Date(),
          },
        });
    } else {
      await db
        .delete(roadmapProgress)
        .where(eq(roadmapProgress.stepId, body.stepId));
    }

    const rows = await db.select().from(roadmapProgress);
    const completedIds = new Set(
      rows.filter((r) => r.completed).map((r) => r.stepId)
    );
    const nextStep = getNextRoadmapStep(completedIds);

    return NextResponse.json({
      ok: true,
      stepId: body.stepId,
      completed: body.completed,
      nextStep,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid roadmap update payload" },
        { status: 400 }
      );
    }
    console.error("Roadmap complete POST error:", err);
    return NextResponse.json(
      { error: "Failed to update roadmap step" },
      { status: 500 }
    );
  }
}
