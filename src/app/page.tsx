"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Cpu,
  Headphones,
  Library,
  Map,
  Mic,
  PenTool,
  Play,
  ShieldAlert,
  Sparkles,
  Target,
} from "lucide-react";
import { BandBadge, StatusPill } from "@/components/BandBadge";
import { useTrainingMode } from "@/components/TrainingModeContext";
import { formatBand, MIN_SUBTEST_BAND, TARGET_OVERALL_BAND } from "@/lib/ielts-scoring";
import type { RoadmapStep } from "@/lib/roadmap";

interface ModuleStat {
  module: "writing" | "speaking" | "reading" | "listening";
  count: number;
  currentBand: number | null;
  bestBand: number | null;
  latestBand: number | null;
  lastPracticedAt: string | null;
  status: "none" | "below_floor" | "above_floor" | "on_target";
}

interface DashboardData {
  exam: {
    type: string;
    date: string;
    daysRemaining: number;
    targetBand: number;
    minSubtestBand: number;
  };
  summary: {
    overallBand: number | null;
    totalSessions: number;
    anyBelowFloor: boolean;
    meetsGoal: boolean;
    vocabTotal: number;
    vocabMastered: number;
  };
  modules: ModuleStat[];
  weakestCriteria: Array<{ name: string; average: number; count: number }>;
  recentSessions: Array<{
    id: number;
    module: string;
    subType: string;
    title: string;
    overallBand: number;
    createdAt: string;
  }>;
  roadmap: {
    totalSteps: number;
    completedCount: number;
    percentComplete: number;
    nextStep: RoadmapStep | null;
  };
  llm: {
    configured: boolean;
    provider: string | null;
    model: string | null;
    generatorProvider: string | null;
    generatorModel: string | null;
    nativeAudioConfigured: boolean;
    nativeAudioModel: string | null;
    whisperConfigured: boolean;
  };
}

const MODULE_META = {
  writing: {
    label: "Academic Writing",
    subtitle: "Task 1 Charts/Tables & Task 2 Essays · Groq AI Examiner",
    href: "/writing",
    icon: PenTool,
    accent: "text-indigo-600 bg-indigo-50",
  },
  speaking: {
    label: "Speaking Studio",
    subtitle: "Parts 1–3 · Mic Recording + Groq Whisper + AI Examiner",
    href: "/speaking",
    icon: Mic,
    accent: "text-emerald-600 bg-emerald-50",
  },
  reading: {
    label: "Academic Reading",
    subtitle: "Timed Passages · TFNG, MCQ & Short Answer + AI Generator",
    href: "/reading",
    icon: BookOpen,
    accent: "text-sky-600 bg-sky-50",
  },
  listening: {
    label: "Listening Simulator",
    subtitle: "Multi-speaker Audio · Exam Mode + Transcript Review",
    href: "/listening",
    icon: Headphones,
    accent: "text-violet-600 bg-violet-50",
  },
};

export default function DashboardPage() {
  const { mode, setMode } = useTrainingMode();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load dashboard");
        if (active) setData(json);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Load error");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-indigo-200">
              <Calendar className="h-3.5 w-3.5" />
              IELTS Academic · Exam Day: December 12, 2026
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {data
                ? `${data.exam.daysRemaining} Days to Exam Day`
                : "IELTS Academic Readiness"}
            </h1>
            <p className="max-w-2xl text-sm text-slate-300">
              Goal: <strong className="text-white">Band {TARGET_OVERALL_BAND.toFixed(1)} overall</strong>{" "}
              with <strong className="text-white">no sub-test below Band {MIN_SUBTEST_BAND.toFixed(1)}</strong>.
              Focus first on lifting any weak module safely past 5.5, then sharpening Writing &amp; Speaking toward 6.5–7.0.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-white/15 bg-white/10 px-5 py-3 text-center backdrop-blur">
              <div className="text-[11px] font-medium uppercase tracking-wider text-indigo-200">
                Projected Overall
              </div>
              <div className="mt-0.5 text-3xl font-extrabold tabular-nums">
                {formatBand(data?.summary.overallBand)}
              </div>
              <div className="text-[11px] text-slate-300">
                Target {TARGET_OVERALL_BAND.toFixed(1)}
              </div>
            </div>

            <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-xs space-y-1.5 backdrop-blur">
              <div className="flex items-center gap-1.5 font-semibold text-white">
                <Cpu className="h-3.5 w-3.5 text-emerald-400" />
                {data?.llm.configured
                  ? `AI Ready: ${data.llm.provider?.toUpperCase()}`
                  : "AI Key Pending"}
              </div>
              <div className="text-[11px] text-slate-300">
                Examiner: {data?.llm.model ?? "Configure API key"}
              </div>
              <div className="text-[11px] text-emerald-300">
                {data?.llm.nativeAudioConfigured
                  ? `Native Audio Pronunciation: ${data.llm.nativeAudioModel}`
                  : data?.llm.whisperConfigured
                    ? "Whisper Voice STT: Active"
                    : "Voice STT: Manual transcript"}
              </div>
            </div>
          </div>
        </div>

        {data?.summary.anyBelowFloor && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-400/40 bg-rose-500/20 px-4 py-2.5 text-sm text-rose-100">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
            <span>
              <strong>Floor Alert:</strong> At least one sub-test is currently below your{" "}
              <strong>Band {MIN_SUBTEST_BAND.toFixed(1)}</strong> minimum. Prioritize it today!
            </span>
          </div>
        )}

        {data?.summary.meetsGoal && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-4 py-2.5 text-sm text-emerald-100">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>
              <strong>Goal Met!</strong> You are hitting Band {TARGET_OVERALL_BAND.toFixed(1)}+ overall with every sub-test safely at or above {MIN_SUBTEST_BAND.toFixed(1)}.
            </span>
          </div>
        )}
      </section>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          Could not load database stats: {error}
        </div>
      )}

      {/* Practice Mode vs Exam Mode Selector */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div
          className={`rounded-2xl border p-5 transition ${
            mode === "practice"
              ? "border-indigo-400 bg-indigo-50/50 ring-2 ring-indigo-100"
              : "border-slate-200 bg-white"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-indigo-700">
              <Sparkles className="h-4 w-4" />
              Practice Mode
            </span>
            {mode === "practice" && (
              <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                Active
              </span>
            )}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Learn without test-day pressure: manual Start/Pause timers, Band 6.5+ tips visible, replayable &amp; seekable Listening audio, and unlimited Speaking retakes.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {mode !== "practice" && (
              <button
                type="button"
                onClick={() => setMode("practice")}
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
              >
                Switch to Practice Mode
              </button>
            )}
            <Link
              href={data?.roadmap.nextStep?.href ?? "/roadmap"}
              onClick={() => setMode("practice")}
              className="rounded-lg border border-indigo-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
            >
              Continue Guided Practice →
            </Link>
          </div>
        </div>

        <div
          className={`rounded-2xl border p-5 transition ${
            mode === "exam"
              ? "border-rose-400 bg-rose-50/60 ring-2 ring-rose-100"
              : "border-slate-200 bg-white"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-rose-700">
              <ShieldAlert className="h-4 w-4" />
              Exam Mode (Real Test Simulation)
            </span>
            {mode === "exam" && (
              <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                Active
              </span>
            )}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Identical to the real IELTS computer test: timers auto-start, hints &amp; pausing are locked, and the app automatically submits and pushes you forward when time expires—even if unfinished.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              href="/exam"
              onClick={() => setMode("exam")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-rose-700"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Start Full 4-Part Exam
            </Link>
            {mode !== "exam" && (
              <button
                type="button"
                onClick={() => setMode("exam")}
                className="rounded-lg border border-rose-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                Enable Exam Mode on Modules
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Guided Chronological Training CTA */}
      <section className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wide text-indigo-600">
              <Map className="h-4 w-4" />
              <span>10-Day Chronological Training Roadmap</span>
              {data && (
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] text-indigo-700">
                  {data.roadmap.completedCount}/{data.roadmap.totalSteps} steps (
                  {data.roadmap.percentComplete}%)
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              {data?.roadmap.nextStep
                ? `Next Up · Day ${data.roadmap.nextStep.day} (${data.roadmap.nextStep.dateLabel}): ${data.roadmap.nextStep.title}`
                : data
                  ? "All 10-Day Roadmap Steps Completed!"
                  : "Loading your next training step..."}
            </h2>
            <p className="text-xs text-slate-600 max-w-2xl">
              {data?.roadmap.nextStep
                ? `${data.roadmap.nextStep.description} (~${data.roadmap.nextStep.estimatedMinutes} min)`
                : "Follow the structured daily plan in order—each completed test automatically unlocks the next step."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/roadmap"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              View Full Plan
            </Link>
            <Link
              href={data?.roadmap.nextStep?.href ?? "/roadmap"}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-indigo-700"
            >
              <Play className="h-4 w-4 fill-current" />
              {data && data.roadmap.completedCount > 0
                ? "Continue Training"
                : "Start Training"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4 Sub-test Cards */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            Sub-Test Readiness (Floor {MIN_SUBTEST_BAND.toFixed(1)} · Target {TARGET_OVERALL_BAND.toFixed(1)})
          </h2>
          <span className="text-xs text-slate-500">
            {data ? `${data.summary.totalSessions} completed sessions` : "Loading..."}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {(["writing", "speaking", "reading", "listening"] as const).map((modKey) => {
            const meta = MODULE_META[modKey];
            const Icon = meta.icon;
            const stat = data?.modules.find((m) => m.module === modKey);
            const bandVal = stat?.currentBand ?? null;
            const pct = bandVal ? Math.min(100, (bandVal / 9) * 100) : 0;

            return (
              <div
                key={modKey}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`rounded-lg p-2.5 ${meta.accent}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900">{meta.label}</h3>
                        <p className="text-xs text-slate-500">{meta.subtitle}</p>
                      </div>
                    </div>
                    <BandBadge band={bandVal} />
                  </div>

                  {/* Band Meter with 5.5 floor & 6.5 target ticks */}
                  <div className="mt-4">
                    <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${
                          stat?.status === "below_floor"
                            ? "bg-rose-500"
                            : stat?.status === "above_floor"
                              ? "bg-amber-500"
                              : stat?.status === "on_target"
                                ? "bg-emerald-500"
                                : "bg-slate-300"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                      {/* 5.5 floor marker (5.5/9 = 61.1%) */}
                      <div
                        title="5.5 Minimum Floor"
                        className="absolute top-0 bottom-0 w-0.5 bg-rose-600/80"
                        style={{ left: `${(MIN_SUBTEST_BAND / 9) * 100}%` }}
                      />
                      {/* 6.5 target marker (6.5/9 = 72.2%) */}
                      <div
                        title="6.5 Target Band"
                        className="absolute top-0 bottom-0 w-0.5 bg-emerald-700"
                        style={{ left: `${(TARGET_OVERALL_BAND / 9) * 100}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                      <StatusPill band={bandVal} />
                      <span>
                        {stat?.count ?? 0} {stat?.count === 1 ? "session" : "sessions"}
                        {stat?.bestBand ? ` · Best ${stat.bestBand.toFixed(1)}` : ""}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <Link
                    href={meta.href}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    Start {meta.label.split(" ")[1] ?? meta.label} session
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom 2-column Insights + Recent History */}
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-1">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Target className="h-4 w-4 text-indigo-600" />
              Weakest Criteria to Target
            </div>
            {data && data.weakestCriteria.length > 0 ? (
              <ul className="mt-3 space-y-2.5">
                {data.weakestCriteria.map((c) => (
                  <li
                    key={c.name}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-slate-700">{c.name}</span>
                    <BandBadge band={c.average} size="sm" />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Complete a Writing or Speaking evaluation to pinpoint your lowest-scoring IELTS criteria.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Library className="h-4 w-4 text-indigo-600" />
                Academic Vocab Bank
              </div>
              <span className="text-xs font-semibold text-indigo-600">
                {data
                  ? `${data.summary.vocabMastered}/${data.summary.vocabTotal} mastered`
                  : "—"}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-600">
              Pre-loaded with Band 6.5–7.5 Task 1 trend verbs, Task 2 academic collocations, and natural Speaking linkers.
            </p>
            <Link
              href="/vocab"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Review flashcards <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-indigo-900">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              10-Day Band 6.5 Strategy
            </div>
            <ul className="mt-2 space-y-1.5 text-xs text-indigo-900/80 list-disc pl-4">
              <li>Do 1 timed Writing Task 1 or Task 2 every day and rewrite your weakest paragraph.</li>
              <li>Record 1 Speaking Part 2 Cue Card daily (hit 90–120 seconds continuously).</li>
              <li>Aim for ≥27/40 in Academic Reading and ≥26/40 in Listening for a safe 6.5.</li>
              <li>Protect your 5.5 floor: never submit under word count or leave blanks in Reading/Listening.</li>
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Recent Practice Sessions</h2>
            <Link
              href="/history"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View full history →
            </Link>
          </div>

          {data && data.recentSessions.length > 0 ? (
            <div className="mt-3 divide-y divide-slate-100">
              {data.recentSessions.map((session) => (
                <div
                  key={session.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                        {session.module}
                      </span>
                      <span className="font-medium text-slate-900">
                        {session.title}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {session.subType} ·{" "}
                      {new Date(session.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <BandBadge band={session.overallBand} size="sm" />
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center">
              <p className="text-sm font-medium text-slate-700">
                No practice sessions recorded yet.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Take a quick baseline test in each of the 4 modules today to calculate your first projected IELTS Band!
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link
                  href="/writing"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Start Writing Task 2
                </Link>
                <Link
                  href="/speaking"
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Start Speaking Cue Card
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
