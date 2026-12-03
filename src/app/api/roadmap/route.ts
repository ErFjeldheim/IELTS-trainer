import { NextResponse } from "next/server";
import { ensureDatabaseReady, getDb } from "@/db";
import { roadmapProgress } from "@/db/schema";
import {
  getNextRoadmapStep,
  groupRoadmapByDay,
  ROADMAP_STEPS,
} from "@/lib/roadmap";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureDatabaseReady();
    const db = getDb();
    const rows = await db.select().from(roadmapProgress);

    const progressByStep = new Map(rows.map((r) => [r.stepId, r]));
    const completedIds = new Set(
      rows.filter((r) => r.completed).map((r) => r.stepId)
    );

    const enrichedSteps = ROADMAP_STEPS.map((step) => {
      const record = progressByStep.get(step.id);
      return {
        ...step,
        completed: Boolean(record?.completed),
        bandScore: record?.bandScore ?? null,
        sessionId: record?.sessionId ?? null,
        completedAt: record?.completedAt ?? null,
      };
    });

    const nextStep = getNextRoadmapStep(completedIds);
    const totalSteps = ROADMAP_STEPS.length;
    const completedCount = completedIds.size;
    const percentComplete =
      totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

    const totalMinutesRemaining = enrichedSteps
      .filter((s) => !s.completed)
      .reduce((sum, s) => sum + s.estimatedMinutes, 0);

    const days = groupRoadmapByDay(ROADMAP_STEPS).map((group) => {
      const daySteps = enrichedSteps.filter((s) => s.day === group.day);
      const dayCompleted = daySteps.filter((s) => s.completed).length;
      return {
        day: group.day,
        dateLabel: group.dateLabel,
        theme: group.theme,
        completedCount: dayCompleted,
        totalCount: daySteps.length,
        isComplete: dayCompleted === daySteps.length,
        steps: daySteps,
      };
    });

    return NextResponse.json({
      summary: {
        totalSteps,
        completedCount,
        percentComplete,
        totalMinutesRemaining,
      },
      nextStep,
      days,
    });
  } catch (err) {
    console.error("Roadmap GET error:", err);
    return NextResponse.json(
      { error: "Failed to load roadmap progress" },
      { status: 500 }
    );
  }
}
