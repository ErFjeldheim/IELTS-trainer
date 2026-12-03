import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { ensureDatabaseReady, getDb } from "@/db";
import {
  practiceSessions,
  roadmapProgress,
  vocabItems,
  type IeltsModule,
} from "@/db/schema";
import {
  calculateOverallBand,
  daysUntilExam,
  EXAM_DATE_ISO,
  getSubtestStatus,
  MIN_SUBTEST_BAND,
  roundIeltsBand,
  TARGET_OVERALL_BAND,
} from "@/lib/ielts-scoring";
import { getLlmStatus } from "@/lib/llm";
import { getNextRoadmapStep, ROADMAP_STEPS } from "@/lib/roadmap";

export const dynamic = "force-dynamic";

const MODULES: IeltsModule[] = ["writing", "speaking", "reading", "listening"];

export async function GET() {
  try {
    await ensureDatabaseReady();
    const db = getDb();

    const [sessions, vocab, roadmapRows] = await Promise.all([
      db
        .select()
        .from(practiceSessions)
        .orderBy(desc(practiceSessions.createdAt))
        .limit(100),
      db.select().from(vocabItems),
      db.select().from(roadmapProgress),
    ]);

    const completedStepIds = new Set(
      roadmapRows.filter((r) => r.completed).map((r) => r.stepId)
    );
    const nextRoadmapStep = getNextRoadmapStep(completedStepIds);

    const moduleStats = MODULES.map((mod) => {
      const modSessions = sessions.filter((s) => s.module === mod);
      // Use average of up to 5 most recent sessions for current band estimate
      const recent = modSessions.slice(0, 5);
      const currentBand =
        recent.length > 0
          ? roundIeltsBand(
              recent.reduce((sum, s) => sum + s.overallBand, 0) / recent.length
            )
          : null;
      const bestBand =
        modSessions.length > 0
          ? Math.max(...modSessions.map((s) => s.overallBand))
          : null;
      const latestSession = modSessions[0] ?? null;

      return {
        module: mod,
        count: modSessions.length,
        currentBand,
        bestBand,
        latestBand: latestSession?.overallBand ?? null,
        lastPracticedAt: latestSession?.createdAt ?? null,
        status: getSubtestStatus(currentBand),
      };
    });

    const overallBand = calculateOverallBand(
      moduleStats.map((m) => m.currentBand)
    );

    const anyBelowFloor = moduleStats.some((m) => m.status === "below_floor");
    const allPracticed = moduleStats.every((m) => m.count > 0);
    const meetsGoal =
      allPracticed &&
      !anyBelowFloor &&
      overallBand !== null &&
      overallBand >= TARGET_OVERALL_BAND;

    // Aggregate criteria averages across Writing & Speaking
    const criteriaSums: Record<string, { sum: number; count: number }> = {};
    for (const s of sessions.slice(0, 20)) {
      if (s.criteriaScores && typeof s.criteriaScores === "object") {
        for (const [k, v] of Object.entries(s.criteriaScores)) {
          if (typeof v === "number" && !Number.isNaN(v)) {
            criteriaSums[k] = criteriaSums[k] ?? { sum: 0, count: 0 };
            criteriaSums[k].sum += v;
            criteriaSums[k].count += 1;
          }
        }
      }
    }

    const weakestCriteria = Object.entries(criteriaSums)
      .map(([name, { sum, count }]) => ({
        name,
        average: Number((sum / count).toFixed(1)),
        count,
      }))
      .sort((a, b) => a.average - b.average)
      .slice(0, 4);

    return NextResponse.json({
      exam: {
        type: "IELTS Academic",
        date: EXAM_DATE_ISO,
        daysRemaining: daysUntilExam(),
        targetBand: TARGET_OVERALL_BAND,
        minSubtestBand: MIN_SUBTEST_BAND,
      },
      summary: {
        overallBand,
        totalSessions: sessions.length,
        anyBelowFloor,
        meetsGoal,
        vocabTotal: vocab.length,
        vocabMastered: vocab.filter((v) => v.mastered).length,
      },
      modules: moduleStats,
      weakestCriteria,
      recentSessions: sessions.slice(0, 10),
      roadmap: {
        totalSteps: ROADMAP_STEPS.length,
        completedCount: completedStepIds.size,
        percentComplete: Math.round(
          (completedStepIds.size / ROADMAP_STEPS.length) * 100
        ),
        nextStep: nextRoadmapStep,
      },
      llm: getLlmStatus(),
    });
  } catch (err) {
    console.error("Dashboard API error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load dashboard data",
      },
      { status: 500 }
    );
  }
}
