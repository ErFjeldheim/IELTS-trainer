"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Loader2, Map, Sparkles } from "lucide-react";
import {
  getFollowingStepAfter,
  getRoadmapStepById,
  ROADMAP_STEPS,
  type RoadmapStep,
} from "@/lib/roadmap";
import { BandBadge } from "@/components/BandBadge";

export async function markRoadmapStepComplete(params: {
  stepId: string | null;
  sessionId?: number;
  bandScore?: number;
}): Promise<RoadmapStep | null> {
  if (!params.stepId) return null;
  try {
    const res = await fetch("/api/roadmap/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stepId: params.stepId,
        completed: true,
        sessionId: params.sessionId ?? null,
        bandScore: params.bandScore ?? null,
      }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return (json.nextStep as RoadmapStep | null) ?? null;
  } catch {
    return null;
  }
}

export function RoadmapStepBanner({
  stepId,
  completed,
  bandScore,
  nextStepOverride,
}: {
  stepId: string | null;
  completed?: boolean;
  bandScore?: number | null;
  nextStepOverride?: RoadmapStep | null;
}) {
  const router = useRouter();
  const [marking, setMarking] = useState(false);
  const [locallyDone, setLocallyDone] = useState(false);
  const [nextStep, setNextStep] = useState<RoadmapStep | null>(null);

  const step = getRoadmapStepById(stepId);
  if (!step) return null;

  const isDone = Boolean(completed || locallyDone);
  const targetNext =
    nextStep ?? nextStepOverride ?? getFollowingStepAfter(step.id);

  async function handleManualComplete(goNext: boolean) {
    if (!step) return;
    setMarking(true);
    const next = await markRoadmapStepComplete({ stepId: step.id });
    setLocallyDone(true);
    setNextStep(next);
    setMarking(false);
    if (goNext) {
      const dest = next?.href ?? getFollowingStepAfter(step.id)?.href ?? "/roadmap";
      router.push(dest);
    }
  }

  return (
    <div
      className={`rounded-xl border p-4 shadow-xs transition-colors ${
        isDone
          ? "border-emerald-300 bg-emerald-50/90"
          : "border-indigo-200 bg-indigo-50/80"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wide">
            {isDone ? (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Roadmap Step Complete
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-indigo-700">
                <Sparkles className="h-3.5 w-3.5" />
                Guided Training · Day {step.day} ({step.dateLabel})
              </span>
            )}
            <span className="text-slate-400">·</span>
            <span className="text-slate-600">
              Step {step.order} of {ROADMAP_STEPS.length}
            </span>
            {typeof bandScore === "number" && (
              <BandBadge band={bandScore} size="sm" />
            )}
          </div>
          <div className="text-sm font-bold text-slate-900">{step.title}</div>
          <p className="text-xs text-slate-600">{step.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/roadmap"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Map className="h-3.5 w-3.5" />
            Full Roadmap
          </Link>

          {isDone ? (
            targetNext ? (
              <Link
                href={targetNext.href}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
              >
                Next: Day {targetNext.day} · {targetNext.title}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <Link
                href="/roadmap"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                All Steps Complete! View Summary
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )
          ) : (
            <button
              onClick={() => handleManualComplete(true)}
              disabled={marking}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {marking ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              {step.autoCompleteOnSubmit
                ? "Skip / Mark Done & Next"
                : "Mark Done & Continue"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
