"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Headphones,
  History,
  Library,
  Loader2,
  Mic,
  PenTool,
  Play,
  Trophy,
} from "lucide-react";
import { BandBadge } from "@/components/BandBadge";
import type { RoadmapModule, RoadmapStep } from "@/lib/roadmap";

interface EnrichedStep extends RoadmapStep {
  completed: boolean;
  bandScore: number | null;
  sessionId: number | null;
  completedAt: string | null;
}

interface DayGroup {
  day: number;
  dateLabel: string;
  theme: string;
  completedCount: number;
  totalCount: number;
  isComplete: boolean;
  steps: EnrichedStep[];
}

interface RoadmapResponse {
  summary: {
    totalSteps: number;
    completedCount: number;
    percentComplete: number;
    totalMinutesRemaining: number;
  };
  nextStep: RoadmapStep | null;
  days: DayGroup[];
}

const MODULE_STYLE: Record<
  RoadmapModule,
  { label: string; badge: string; icon: typeof PenTool }
> = {
  writing: {
    label: "Writing",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
    icon: PenTool,
  },
  speaking: {
    label: "Speaking",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: Mic,
  },
  reading: {
    label: "Reading",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    icon: BookOpen,
  },
  listening: {
    label: "Listening",
    badge: "bg-violet-50 text-violet-700 border-violet-200",
    icon: Headphones,
  },
  vocab: {
    label: "Vocab",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    icon: Library,
  },
  history: {
    label: "Review",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    icon: History,
  },
};

export default function RoadmapPage() {
  const [data, setData] = useState<RoadmapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  async function fetchRoadmap() {
    const res = await fetch("/api/roadmap");
    if (res.ok) {
      const json = (await res.json()) as RoadmapResponse;
      setData(json);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/roadmap")
      .then((r) => (r.ok ? r.json() : null))
      .then((json: RoadmapResponse | null) => {
        if (active && json) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function toggleStep(step: EnrichedStep) {
    setTogglingId(step.id);
    try {
      const res = await fetch("/api/roadmap/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stepId: step.id,
          completed: !step.completed,
        }),
      });
      if (res.ok) {
        await fetchRoadmap();
      }
    } finally {
      setTogglingId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-slate-500 gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading your 10-day IELTS Academic roadmap...
      </div>
    );
  }

  const nextStep = data?.nextStep ?? null;
  const summary = data?.summary;
  const hasStarted = (summary?.completedCount ?? 0) > 0;
  const hoursRemaining = summary
    ? (summary.totalMinutesRemaining / 60).toFixed(1)
    : "0";

  return (
    <div className="space-y-6">
      {/* Start Training Hero Card */}
      <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-950 p-6 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-200">
              <Calendar className="h-3.5 w-3.5" />
              10-Day Chronological Plan · Dec 3 → Dec 12
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {nextStep
                ? hasStarted
                  ? `Up Next: Day ${nextStep.day} (${nextStep.dateLabel})`
                  : "Your IELTS Academic Training Roadmap"
                : "Roadmap Complete — You Are Ready for Dec 12!"}
            </h1>
            {nextStep ? (
              <p className="text-sm text-slate-300">
                <strong className="text-white">
                  Step {nextStep.order}/{summary?.totalSteps}: {nextStep.title}
                </strong>{" "}
                — {nextStep.description}
              </p>
            ) : (
              <p className="text-sm text-emerald-200">
                You have completed all {summary?.totalSteps} scheduled sessions!
                Get a full night of sleep and trust your preparation.
              </p>
            )}
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-3 shrink-0">
            {nextStep ? (
              <Link
                href={nextStep.href}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-md transition hover:bg-emerald-400"
              >
                <Play className="h-4 w-4 fill-current" />
                {hasStarted ? "Continue Training" : "Start Training"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-5 py-3 text-sm font-bold text-emerald-200">
                <Trophy className="h-5 w-5" />
                100% Completed
              </div>
            )}
            <div className="text-xs text-slate-300 text-center sm:text-right">
              {summary?.completedCount ?? 0} of {summary?.totalSteps ?? 0} steps
              done · ~{hoursRemaining}h remaining
            </div>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="mt-5">
          <div className="flex items-center justify-between text-xs text-indigo-200 mb-1.5">
            <span>Overall Roadmap Progress</span>
            <span className="font-bold text-white">
              {summary?.percentComplete ?? 0}%
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all"
              style={{ width: `${summary?.percentComplete ?? 0}%` }}
            />
          </div>
        </div>
      </section>

      {/* Chronological Day-by-Day Timeline */}
      <section className="space-y-4">
        {(data?.days ?? []).map((dayGroup) => {
          const isCurrentDay = nextStep?.day === dayGroup.day;
          const totalDayMinutes = dayGroup.steps.reduce(
            (sum, s) => sum + s.estimatedMinutes,
            0
          );

          return (
            <div
              key={dayGroup.day}
              className={`rounded-2xl border bg-white overflow-hidden transition-shadow ${
                isCurrentDay
                  ? "border-indigo-400 ring-2 ring-indigo-100 shadow-sm"
                  : dayGroup.isComplete
                    ? "border-emerald-200"
                    : "border-slate-200"
              }`}
            >
              {/* Day Header */}
              <div
                className={`flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5 ${
                  isCurrentDay
                    ? "bg-indigo-50/70 border-indigo-100"
                    : dayGroup.isComplete
                      ? "bg-emerald-50/50 border-emerald-100"
                      : "bg-slate-50/70 border-slate-100"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                      isCurrentDay
                        ? "bg-indigo-600 text-white"
                        : dayGroup.isComplete
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    Day {dayGroup.day} · {dayGroup.dateLabel}
                  </span>
                  <h2 className="text-sm font-bold text-slate-900">
                    {dayGroup.theme}
                  </h2>
                  {isCurrentDay && (
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                      Active Focus
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    ~{totalDayMinutes} min
                  </span>
                  <span className="font-semibold text-slate-700">
                    {dayGroup.completedCount}/{dayGroup.totalCount} done
                  </span>
                </div>
              </div>

              {/* Steps List */}
              <div className="divide-y divide-slate-100">
                {dayGroup.steps.map((step) => {
                  const meta = MODULE_STYLE[step.module];
                  const Icon = meta.icon;
                  const isUpNext = nextStep?.id === step.id;

                  return (
                    <div
                      key={step.id}
                      className={`flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center ${
                        isUpNext ? "bg-indigo-50/40" : ""
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          onClick={() => toggleStep(step)}
                          disabled={togglingId === step.id}
                          title={
                            step.completed
                              ? "Mark incomplete"
                              : "Mark completed"
                          }
                          className="mt-0.5 shrink-0 text-slate-400 hover:text-indigo-600 disabled:opacity-50"
                        >
                          {togglingId === step.id ? (
                            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                          ) : step.completed ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                          ) : (
                            <Circle className="h-5 w-5" />
                          )}
                        </button>

                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold text-slate-400">
                              #{step.order}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                            >
                              <Icon className="h-3 w-3" />
                              {meta.label}
                            </span>
                            <span
                              className={`text-sm font-bold ${
                                step.completed
                                  ? "text-slate-500 line-through"
                                  : "text-slate-900"
                              }`}
                            >
                              {step.title}
                            </span>
                            {isUpNext && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                                Next Up
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600">
                            {step.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2.5 pl-8 sm:pl-0 shrink-0">
                        <span className="text-xs text-slate-400">
                          {step.estimatedMinutes}m
                        </span>
                        {step.bandScore !== null && (
                          <BandBadge band={step.bandScore} size="sm" />
                        )}
                        <Link
                          href={step.href}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                            isUpNext
                              ? "bg-indigo-600 text-white shadow-xs hover:bg-indigo-700"
                              : step.completed
                                ? "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                : "border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                          }`}
                        >
                          {isUpNext ? (
                            <>
                              <Play className="h-3 w-3 fill-current" />
                              Start Now
                            </>
                          ) : step.completed ? (
                            "Redo"
                          ) : (
                            "Start"
                          )}
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
