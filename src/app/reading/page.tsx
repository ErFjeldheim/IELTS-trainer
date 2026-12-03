"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Loader2,
  Send,
  Sparkles,
  XCircle,
} from "lucide-react";
import { BandBadge, StatusPill } from "@/components/BandBadge";
import {
  markRoadmapStepComplete,
  RoadmapStepBanner,
} from "@/components/RoadmapStepBanner";
import { useTrainingMode } from "@/components/TrainingModeContext";
import { READING_PASSAGES, type ReadingPassage } from "@/lib/ielts-content";
import type { RoadmapStep } from "@/lib/roadmap";

interface GradedResult {
  overallBand: number;
  correctCount: number;
  totalCount: number;
  accuracyPct: number;
  results: Array<{
    id: string;
    prompt: string;
    userAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
    explanation: string;
  }>;
}

function ReadingExamContent() {
  const { isExamMode } = useTrainingMode();
  const searchParams = useSearchParams();
  const roadmapStepId = searchParams.get("roadmapStep");
  const requestedPassageId = searchParams.get("passage");
  const initialPassage =
    READING_PASSAGES.find((p) => p.id === requestedPassageId) ??
    READING_PASSAGES[0];
  const shouldAutogen = searchParams.get("autogen") === "1";

  const [passages, setPassages] = useState<ReadingPassage[]>(READING_PASSAGES);
  const [selectedId, setSelectedId] = useState<string>(initialPassage.id);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(
    initialPassage.recommendedMinutes * 60
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  const [topicHint, setTopicHint] = useState("");
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [graded, setGraded] = useState<GradedResult | null>(null);
  const [roadmapCompleted, setRoadmapCompleted] = useState(false);
  const [nextRoadmapStep, setNextRoadmapStep] = useState<RoadmapStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const autogenRef = useRef(false);
  const autoSubmittedRef = useRef(false);
  const handleSubmitRef = useRef<() => void>(() => {});

  const activePassage =
    passages.find((p) => p.id === selectedId) ?? passages[0];

  useEffect(() => {
    if (!shouldAutogen || autogenRef.current) return;
    autogenRef.current = true;
    let active = true;
    fetch("/api/reading/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to generate passage");
        if (active && json.passage) {
          const newPassage: ReadingPassage = json.passage;
          setPassages((prev) => [newPassage, ...prev]);
          setSelectedId(newPassage.id);
          setSecondsLeft(newPassage.recommendedMinutes * 60);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to generate passage"
          );
        }
      });
    return () => {
      active = false;
    };
  }, [shouldAutogen]);

  const activeTimerRunning = isExamMode
    ? !graded && !submitting && secondsLeft > 0
    : timerRunning;

  useEffect(() => {
    if (!activeTimerRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [activeTimerRunning]);

  // Exam Mode: auto-submit immediately when timer hits 00:00
  useEffect(() => {
    if (
      isExamMode &&
      secondsLeft === 0 &&
      !graded &&
      !submitting &&
      !autoSubmittedRef.current
    ) {
      autoSubmittedRef.current = true;
      handleSubmitRef.current();
    }
  }, [isExamMode, secondsLeft, graded, submitting]);

  function selectPassage(p: ReadingPassage) {
    setSelectedId(p.id);
    setAnswers({});
    setGraded(null);
    setError(null);
    setSecondsLeft(p.recommendedMinutes * 60);
    setElapsedSeconds(0);
    setTimerRunning(false);
    autoSubmittedRef.current = false;
  }

  async function handleGeneratePassage() {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/reading/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topicHint: topicHint.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate passage");
      const newPassage: ReadingPassage = json.passage;
      setPassages((prev) => [newPassage, ...prev]);
      selectPassage(newPassage);
      setTopicHint("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate passage"
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubmit() {
    if (!activePassage) return;
    setSubmitting(true);
    setTimerRunning(false);
    setError(null);
    try {
      const res = await fetch("/api/reading/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passageId: activePassage.id,
          title: activePassage.title,
          durationSeconds: elapsedSeconds,
          questions: activePassage.questions.map((q) => ({
            id: q.id,
            prompt: q.prompt,
            acceptedAnswers: q.acceptedAnswers,
            explanation: q.explanation,
            userAnswer: answers[q.id] ?? "",
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Grading failed");
      setGraded(json.result);
      if (roadmapStepId) {
        const next = await markRoadmapStepComplete({
          stepId: roadmapStepId,
          sessionId: json.sessionId,
          bandScore: json.result.overallBand,
        });
        setRoadmapCompleted(true);
        setNextRoadmapStep(next);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit");
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    handleSubmitRef.current = () => {
      void handleSubmit();
    };
  });

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="space-y-6">
      <RoadmapStepBanner
        stepId={roadmapStepId}
        completed={roadmapCompleted}
        bandScore={graded?.overallBand ?? null}
        nextStepOverride={nextRoadmapStep}
      />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Academic Reading Exam
          </h1>
          <p className="text-sm text-slate-600">
            Timed Academic passages with True/False/Not Given, MCQ, and Short Answer — scaled to the official 40-question IELTS Academic Band table.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={topicHint}
            onChange={(e) => setTopicHint(e.target.value)}
            placeholder="Optional AI topic (e.g. robotics)..."
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
          />
          <button
            onClick={handleGeneratePassage}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100 disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Generate New Passage
          </button>
        </div>
      </div>

      {/* Passage Tabs */}
      <div className="flex flex-wrap gap-2">
        {passages.map((p) => (
          <button
            key={p.id}
            onClick={() => selectPassage(p)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              activePassage?.id === p.id
                ? "border-sky-600 bg-sky-50 text-sky-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {p.title}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {activePassage && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Academic Passage */}
          <article className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:max-h-[75vh] lg:overflow-y-auto">
            <div>
              <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                {activePassage.topic}
              </span>
              <h2 className="mt-2 text-xl font-bold text-slate-900">
                {activePassage.title}
              </h2>
            </div>

            <div className="space-y-4">
              {activePassage.paragraphs.map((para) => (
                <div key={para.label} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-bold text-slate-700">
                    {para.label}
                  </span>
                  <p className="text-sm leading-relaxed text-slate-800">
                    {para.text}
                  </p>
                </div>
              ))}
            </div>
          </article>

          {/* Right: Questions */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <Clock
                  className={`h-4 w-4 ${secondsLeft <= 120 && isExamMode ? "text-rose-600 animate-pulse" : "text-sky-600"}`}
                />
                <span
                  className={`font-mono text-sm font-bold ${
                    secondsLeft <= 120 && isExamMode ? "text-rose-600" : ""
                  }`}
                >
                  {mm}:{ss}
                </span>
              </div>
              {isExamMode ? (
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-rose-700">
                  Exam Clock · Auto-Submits at 00:00
                </span>
              ) : (
                <button
                  onClick={() => setTimerRunning((r) => !r)}
                  className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {timerRunning ? "Pause Timer" : "Start Timer"}
                </button>
              )}
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
              {activePassage.questions.map((q, idx) => {
                const resItem = graded?.results.find((r) => r.id === q.id);
                return (
                  <div
                    key={q.id}
                    className={`rounded-lg border p-3.5 text-sm ${
                      resItem
                        ? resItem.isCorrect
                          ? "border-emerald-200 bg-emerald-50/40"
                          : "border-rose-200 bg-rose-50/40"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="font-medium text-slate-900">
                      <span className="mr-1.5 font-bold text-sky-700">
                        Q{idx + 1}.
                      </span>
                      {q.prompt}
                    </div>

                    {q.type === "short" ? (
                      <input
                        type="text"
                        disabled={Boolean(graded)}
                        value={answers[q.id] ?? ""}
                        onChange={(e) => {
                          if (!timerRunning && elapsedSeconds === 0)
                            setTimerRunning(true);
                          setAnswers((prev) => ({
                            ...prev,
                            [q.id]: e.target.value,
                          }));
                        }}
                        placeholder="Type your exact answer..."
                        className="mt-2.5 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-sky-500 focus:outline-none disabled:bg-slate-50"
                      />
                    ) : (
                      <div className="mt-2.5 space-y-1.5">
                        {(q.options ?? []).map((opt) => (
                          <label
                            key={opt}
                            className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs transition ${
                              answers[q.id] === opt
                                ? "border-sky-500 bg-sky-50 font-semibold text-sky-900"
                                : "border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              type="radio"
                              name={q.id}
                              disabled={Boolean(graded)}
                              checked={answers[q.id] === opt}
                              onChange={() => {
                                if (!timerRunning && elapsedSeconds === 0)
                                  setTimerRunning(true);
                                setAnswers((prev) => ({ ...prev, [q.id]: opt }));
                              }}
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {resItem && (
                      <div className="mt-2.5 rounded-md bg-white/80 p-2.5 text-xs space-y-1 border border-slate-200/70">
                        <div className="flex items-center gap-1.5 font-semibold">
                          {resItem.isCorrect ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 text-rose-600" />
                          )}
                          <span>
                            {resItem.isCorrect
                              ? "Correct!"
                              : `Correct answer: ${resItem.correctAnswer}`}
                          </span>
                        </div>
                        <p className="text-slate-600">{resItem.explanation}</p>
                      </div>
                    )}
                  </div>
                );
              })}

              {!graded ? (
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Submit &amp; Calculate Reading Band
                </button>
              ) : (
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      Score: {graded.correctCount}/{graded.totalCount} (
                      {graded.accuracyPct}%)
                    </div>
                    <div className="mt-1">
                      <StatusPill band={graded.overallBand} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <BandBadge band={graded.overallBand} size="lg" />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ReadingPage() {
  return (
    <Suspense fallback={null}>
      <ReadingExamContent />
    </Suspense>
  );
}
