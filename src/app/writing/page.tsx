"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BookmarkPlus,
  Check,
  Clock,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import { BandBadge, StatusPill } from "@/components/BandBadge";
import {
  markRoadmapStepComplete,
  RoadmapStepBanner,
} from "@/components/RoadmapStepBanner";
import { formatTask1DataSummary, Task1Visual } from "@/components/Task1Visual";
import { useTrainingMode } from "@/components/TrainingModeContext";
import { WRITING_PROMPTS, type WritingPrompt } from "@/lib/ielts-content";
import { countWords } from "@/lib/ielts-scoring";
import type { RoadmapStep } from "@/lib/roadmap";

interface WritingEvaluation {
  overallBand: number;
  wordCount: number;
  minWords: number;
  meetsFloor: boolean;
  meetsTarget: boolean;
  provider: string;
  model: string;
  criteria: {
    taskAchievement: { band: number; comment: string };
    coherenceCohesion: { band: number; comment: string };
    lexicalResource: { band: number; comment: string };
    grammaticalRange: { band: number; comment: string };
  };
  examinerSummary: string;
  strengths: string[];
  priorityImprovements: string[];
  corrections: Array<{ original: string; improved: string; reason: string }>;
  vocabUpgrades: Array<{ basic: string; academic: string; example: string }>;
  band7Rewrite: string;
}

function WritingLabContent() {
  const { isExamMode } = useTrainingMode();
  const searchParams = useSearchParams();
  const roadmapStepId = searchParams.get("roadmapStep");
  const initialTask: "task1" | "task2" =
    searchParams.get("task") === "task1" ? "task1" : "task2";
  const requestedPromptId = searchParams.get("prompt");
  const initialPromptId =
    WRITING_PROMPTS.find(
      (p) => p.id === requestedPromptId && p.taskType === initialTask
    )?.id ??
    WRITING_PROMPTS.find((p) => p.taskType === initialTask)?.id ??
    "t2-ai-education";
  const shouldAutogen = searchParams.get("autogen") === "1";

  const [taskType, setTaskType] = useState<"task1" | "task2">(initialTask);
  const [prompts, setPrompts] = useState<WritingPrompt[]>(WRITING_PROMPTS);
  const [selectedId, setSelectedId] = useState<string>(initialPromptId);
  const [customMode, setCustomMode] = useState(false);
  const [customTitle, setCustomTitle] = useState("Custom Academic Prompt");
  const [customPrompt, setCustomPrompt] = useState("");
  const [essay, setEssay] = useState("");

  // Countdown timer
  const [secondsLeft, setSecondsLeft] = useState(
    (initialTask === "task1" ? 20 : 40) * 60
  );
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [generating, setGenerating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<WritingEvaluation | null>(null);
  const [roadmapCompleted, setRoadmapCompleted] = useState(false);
  const [nextRoadmapStep, setNextRoadmapStep] = useState<RoadmapStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedVocab, setSavedVocab] = useState<Record<string, boolean>>({});
  const autogenRef = useRef(false);
  const autoSubmittedRef = useRef(false);
  const handleEvaluateRef = useRef<() => void>(() => {});

  const filteredPrompts = useMemo(
    () => prompts.filter((p) => p.taskType === taskType),
    [prompts, taskType]
  );

  const activePrompt = useMemo(
    () => filteredPrompts.find((p) => p.id === selectedId) ?? filteredPrompts[0],
    [filteredPrompts, selectedId]
  );

  const minWords = taskType === "task1" ? 150 : 250;
  const wordCount = countWords(essay);

  useEffect(() => {
    if (!shouldAutogen || autogenRef.current) return;
    autogenRef.current = true;
    let active = true;
    fetch("/api/writing/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskType: initialTask }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to generate prompt");
        if (active && json.prompt) {
          const newPrompt: WritingPrompt = json.prompt;
          setPrompts((prev) => [newPrompt, ...prev]);
          setSelectedId(newPrompt.id);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Prompt generation failed"
          );
        }
      });
    return () => {
      active = false;
    };
  }, [shouldAutogen, initialTask]);

  const activeTimerRunning = isExamMode
    ? !evaluation && !evaluating && secondsLeft > 0
    : timerRunning;

  useEffect(() => {
    if (!activeTimerRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [activeTimerRunning]);

  // Exam Mode: auto-submit immediately when countdown reaches 00:00
  useEffect(() => {
    if (
      isExamMode &&
      secondsLeft === 0 &&
      !evaluation &&
      !evaluating &&
      !autoSubmittedRef.current
    ) {
      autoSubmittedRef.current = true;
      handleEvaluateRef.current();
    }
  }, [isExamMode, secondsLeft, evaluation, evaluating]);

  function switchTaskType(next: "task1" | "task2") {
    setTaskType(next);
    setCustomMode(false);
    const first = prompts.find((p) => p.taskType === next);
    if (first) setSelectedId(first.id);
    setSecondsLeft((next === "task1" ? 20 : 40) * 60);
    setElapsedSeconds(0);
    setTimerRunning(false);
    setEvaluation(null);
    setError(null);
    autoSubmittedRef.current = false;
  }

  async function handleGeneratePrompt() {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/writing/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskType }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate prompt");
      const newPrompt: WritingPrompt = json.prompt;
      setPrompts((prev) => [newPrompt, ...prev]);
      setCustomMode(false);
      setSelectedId(newPrompt.id);
      setEvaluation(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Prompt generation failed");
    } finally {
      setGenerating(false);
    }
  }

  async function handleEvaluate() {
    setEvaluating(true);
    setTimerRunning(false);
    setError(null);
    setEvaluation(null);

    const promptText = customMode ? customPrompt.trim() : activePrompt?.prompt ?? "";
    const titleText = customMode ? customTitle.trim() : activePrompt?.title ?? "Writing Practice";

    if (!promptText) {
      setError("Please enter or select a prompt first.");
      setEvaluating(false);
      return;
    }

    if (essay.trim().length < 20) {
      setError(
        isExamMode
          ? "Time expired before 20 characters were written. In the real IELTS exam, an incomplete response receives Band 0–1."
          : "Please write at least 20 characters before submitting."
      );
      setEvaluating(false);
      return;
    }

    try {
      const res = await fetch("/api/writing/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskType,
          title: titleText,
          prompt: promptText,
          chartSummary: customMode
            ? undefined
            : formatTask1DataSummary(activePrompt?.chartData),
          essay,
          durationSeconds: elapsedSeconds,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Evaluation failed");
      setEvaluation(json.evaluation);
      if (roadmapStepId) {
        const next = await markRoadmapStepComplete({
          stepId: roadmapStepId,
          sessionId: json.sessionId,
          bandScore: json.evaluation.overallBand,
        });
        setRoadmapCompleted(true);
        setNextRoadmapStep(next);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to evaluate essay");
    } finally {
      setEvaluating(false);
    }
  }

  useEffect(() => {
    handleEvaluateRef.current = () => {
      void handleEvaluate();
    };
  });

  async function saveUpgradeToVocab(upgrade: {
    basic: string;
    academic: string;
    example: string;
  }) {
    try {
      const res = await fetch("/api/vocab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          term: upgrade.academic,
          partOfSpeech: "academic phrase",
          definition: `Academic upgrade for "${upgrade.basic}"`,
          example: upgrade.example,
          upgradeFrom: upgrade.basic,
          category: taskType === "task1" ? "writing_task1" : "writing_task2",
        }),
      });
      if (res.ok) {
        setSavedVocab((prev) => ({ ...prev, [upgrade.academic]: true }));
      }
    } catch {
      // ignore silently
    }
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="space-y-6">
      <RoadmapStepBanner
        stepId={roadmapStepId}
        completed={roadmapCompleted}
        bandScore={evaluation?.overallBand ?? null}
        nextStepOverride={nextRoadmapStep}
      />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Academic Writing Lab
          </h1>
          <p className="text-sm text-slate-600">
            Timed Task 1 &amp; Task 2 practice graded strictly by official IELTS Band 0–9 criteria.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              onClick={() => switchTaskType("task1")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                taskType === "task1"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Task 1 (150w · 20m)
            </button>
            <button
              onClick={() => switchTaskType("task2")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                taskType === "task2"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Task 2 (250w · 40m)
            </button>
          </div>

          <button
            onClick={handleGeneratePrompt}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            New AI Prompt
          </button>
        </div>
      </div>

      {/* Prompt selector bar */}
      <div className="flex flex-wrap items-center gap-2">
        {filteredPrompts.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              setCustomMode(false);
              setSelectedId(p.id);
              setEvaluation(null);
            }}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              !customMode && activePrompt?.id === p.id
                ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {p.title}
          </button>
        ))}
        <button
          onClick={() => setCustomMode(true)}
          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
            customMode
              ? "border-indigo-600 bg-indigo-50 text-indigo-700"
              : "border-dashed border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          + Custom Prompt
        </button>
      </div>

      {/* Split Exam Workspace */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left: Prompt & Visual Data */}
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            {customMode ? (
              <div className="space-y-3">
                <input
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Prompt title"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold"
                />
                <textarea
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  rows={5}
                  placeholder="Paste any IELTS Academic Writing prompt here..."
                  className="w-full rounded-lg border border-slate-200 p-3 text-sm"
                />
              </div>
            ) : (
              activePrompt && (
                <div className="space-y-4">
                  <div>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {activePrompt.category}
                    </span>
                    <h2 className="mt-2 text-lg font-bold text-slate-900">
                      {activePrompt.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-700">
                      {activePrompt.prompt}
                    </p>
                  </div>

                  {activePrompt.chartData && (
                    <Task1Visual data={activePrompt.chartData} />
                  )}

                  {!isExamMode && (
                    <div className="rounded-lg bg-slate-50 p-3.5">
                      <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Band 6.5+ Checklist (Practice Mode)
                      </div>
                      <ul className="mt-1.5 space-y-1 text-xs text-slate-600 list-disc pl-4">
                        {activePrompt.tips.map((tip) => (
                          <li key={tip}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        </div>

        {/* Right: Exam Editor */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-slate-500" />
              <span
                className={`font-mono text-sm font-bold ${
                  secondsLeft < 180 ? "text-rose-600" : "text-slate-800"
                }`}
              >
                {mm}:{ss}
              </span>
              {isExamMode ? (
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-700">
                  Exam Clock · Auto-Submits at 00:00
                </span>
              ) : (
                <>
                  <button
                    onClick={() => setTimerRunning((r) => !r)}
                    className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                    title={timerRunning ? "Pause timer" : "Start timer"}
                  >
                    {timerRunning ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    onClick={() => {
                      setTimerRunning(false);
                      setSecondsLeft((taskType === "task1" ? 20 : 40) * 60);
                      setElapsedSeconds(0);
                    }}
                    className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                    title="Reset timer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isExamMode && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                  Spellcheck OFF
                </span>
              )}
              <div
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  wordCount >= minWords
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                {wordCount} / {minWords} words min
              </div>
            </div>
          </div>

          <textarea
            value={essay}
            spellCheck={!isExamMode}
            autoCorrect={isExamMode ? "off" : "on"}
            autoCapitalize={isExamMode ? "off" : "sentences"}
            onChange={(e) => {
              setEssay(e.target.value);
              if (!timerRunning && e.target.value.length > 0 && elapsedSeconds === 0) {
                setTimerRunning(true);
              }
            }}
            rows={15}
            placeholder={
              taskType === "task1"
                ? "Begin with a paraphrased introduction, followed by a clear Overview paragraph summarizing the key trends..."
                : "Write your IELTS Academic Task 2 essay here (aim for 4 well-developed paragraphs, 260–310 words)..."
            }
            className="flex-1 resize-y rounded-lg border border-slate-200 p-3.5 text-sm leading-relaxed text-slate-800 focus:border-indigo-500 focus:outline-none"
          />

          {error && (
            <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              onClick={() => {
                setEssay("");
                setEvaluation(null);
              }}
              className="text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              Clear draft
            </button>
            <button
              onClick={handleEvaluate}
              disabled={evaluating || wordCount < 10}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
            >
              {evaluating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Grading with IELTS Examiner...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Submit for Band Evaluation
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Examiner Evaluation Report */}
      {evaluation && (
        <section className="space-y-5 rounded-2xl border border-indigo-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                IELTS Examiner Report · {evaluation.provider} ({evaluation.model})
              </div>
              <h2 className="mt-1 text-xl font-bold text-slate-900">
                Writing Evaluation Results
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-600">
                {evaluation.examinerSummary}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <BandBadge band={evaluation.overallBand} size="lg" />
              <StatusPill band={evaluation.overallBand} />
            </div>
          </div>

          {/* 4 Criteria Grid */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label:
                  taskType === "task1" ? "Task Achievement" : "Task Response",
                data: evaluation.criteria.taskAchievement,
              },
              {
                label: "Coherence & Cohesion",
                data: evaluation.criteria.coherenceCohesion,
              },
              {
                label: "Lexical Resource",
                data: evaluation.criteria.lexicalResource,
              },
              {
                label: "Grammatical Range",
                data: evaluation.criteria.grammaticalRange,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">
                    {item.label}
                  </span>
                  <BandBadge band={item.data.band} size="sm" />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {item.data.comment}
                </p>
              </div>
            ))}
          </div>

          {/* Strengths & Priority Fixes */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <h3 className="text-sm font-bold text-emerald-900">Strengths</h3>
              <ul className="mt-2 space-y-1.5 text-xs text-emerald-900/90 list-disc pl-4">
                {evaluation.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <h3 className="text-sm font-bold text-amber-900">
                Priority Fixes to Reach Band 6.5+
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-amber-950/90 list-disc pl-4">
                {evaluation.priorityImprovements.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Inline Corrections */}
          {evaluation.corrections.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-bold text-slate-900">
                Line-by-Line Grammar &amp; Clarity Corrections
              </h3>
              <div className="space-y-2.5">
                {evaluation.corrections.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 p-3 text-xs space-y-1"
                  >
                    <div className="text-rose-700 line-through">
                      {c.original}
                    </div>
                    <div className="font-semibold text-emerald-700">
                      → {c.improved}
                    </div>
                    <div className="text-slate-600">{c.reason}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Vocabulary Upgrades */}
          {evaluation.vocabUpgrades.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-bold text-slate-900">
                Academic Vocabulary Upgrades
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {evaluation.vocabUpgrades.map((u, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col justify-between rounded-lg border border-slate-200 p-3.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400">{u.basic}</span>
                        <span>→</span>
                        <span className="font-bold text-indigo-700">
                          {u.academic}
                        </span>
                      </div>
                      <p className="mt-1.5 italic text-slate-600">
                        &ldquo;{u.example}&rdquo;
                      </p>
                    </div>
                    <button
                      onClick={() => saveUpgradeToVocab(u)}
                      disabled={savedVocab[u.academic]}
                      className="mt-2.5 inline-flex w-fit items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
                    >
                      {savedVocab[u.academic] ? (
                        <>
                          <Check className="h-3 w-3" /> Saved to Vocab Bank
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-3 w-3" /> Save to Vocab Bank
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Band 7+ Sample Rewrite */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
            <h3 className="text-sm font-bold text-indigo-950">
              Band 7.0+ Model Paragraph Rewrite
            </h3>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-800">
              {evaluation.band7Rewrite}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

export default function WritingPage() {
  return (
    <Suspense fallback={null}>
      <WritingLabContent />
    </Suspense>
  );
}
