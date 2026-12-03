"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  Headphones,
  Loader2,
  Play,
  Send,
  Sparkles,
  Square,
  XCircle,
} from "lucide-react";
import { BandBadge, StatusPill } from "@/components/BandBadge";
import {
  markRoadmapStepComplete,
  RoadmapStepBanner,
} from "@/components/RoadmapStepBanner";
import {
  LISTENING_EXERCISES,
  type ListeningExercise,
} from "@/lib/ielts-content";
import type { RoadmapStep } from "@/lib/roadmap";

interface GradedListening {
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

function ListeningSimulatorContent() {
  const searchParams = useSearchParams();
  const roadmapStepId = searchParams.get("roadmapStep");
  const requestedExerciseId = searchParams.get("exercise");
  const initialExercise =
    LISTENING_EXERCISES.find((e) => e.id === requestedExerciseId) ??
    LISTENING_EXERCISES[0];
  const autogenParam = searchParams.get("autogen");
  const autogenSection: "section3" | "section4" | null =
    autogenParam === "section3" || autogenParam === "section4"
      ? autogenParam
      : null;

  const [exercises, setExercises] =
    useState<ListeningExercise[]>(LISTENING_EXERCISES);
  const [selectedId, setSelectedId] = useState<string>(initialExercise.id);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [strictExamMode, setStrictExamMode] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [hasPlayedOnce, setHasPlayedOnce] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTurnIdx, setCurrentTurnIdx] = useState<number>(-1);
  const [showTranscript, setShowTranscript] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [graded, setGraded] = useState<GradedListening | null>(null);
  const [roadmapCompleted, setRoadmapCompleted] = useState(false);
  const [nextRoadmapStep, setNextRoadmapStep] = useState<RoadmapStep | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cancelledRef = useRef(false);
  const autogenRef = useRef(false);

  const activeExercise =
    exercises.find((e) => e.id === selectedId) ?? exercises[0];

  useEffect(() => {
    if (!autogenSection || autogenRef.current) return;
    autogenRef.current = true;
    let active = true;
    fetch("/api/listening/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sectionType: autogenSection }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to generate exercise");
        if (active && json.exercise) {
          const newEx: ListeningExercise = json.exercise;
          setExercises((prev) => [newEx, ...prev]);
          setSelectedId(newEx.id);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to generate listening"
          );
        }
      });
    return () => {
      active = false;
    };
  }, [autogenSection]);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function stopAudio() {
    cancelledRef.current = true;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setCurrentTurnIdx(-1);
  }

  function selectExercise(ex: ListeningExercise) {
    stopAudio();
    setSelectedId(ex.id);
    setAnswers({});
    setHasPlayedOnce(false);
    setShowTranscript(false);
    setGraded(null);
    setError(null);
    setStartedAt(null);
  }

  function playAudio() {
    if (!activeExercise) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setError(
        "Your browser does not support Web Speech audio playback. Use Study Mode and reveal the transcript."
      );
      return;
    }
    if (strictExamMode && hasPlayedOnce && !graded) {
      return;
    }

    stopAudio();
    cancelledRef.current = false;
    setIsPlaying(true);
    setHasPlayedOnce(true);
    if (!startedAt) setStartedAt(Date.now());

    const voices = window.speechSynthesis
      .getVoices()
      .filter((v) => v.lang.toLowerCase().startsWith("en"));

    const speakTurn = (index: number) => {
      if (cancelledRef.current || index >= activeExercise.turns.length) {
        setIsPlaying(false);
        setCurrentTurnIdx(-1);
        return;
      }

      const turn = activeExercise.turns[index];
      setCurrentTurnIdx(index);

      const utter = new SpeechSynthesisUtterance(turn.text);
      utter.lang = "en-GB";
      utter.rate = playbackRate;
      if (turn.role === "female") {
        utter.pitch = 1.12;
        if (voices[0]) utter.voice = voices[0];
      } else if (turn.role === "male") {
        utter.pitch = 0.88;
        if (voices[1]) utter.voice = voices[1];
      } else {
        utter.pitch = 0.96;
        if (voices[0]) utter.voice = voices[0];
      }

      utter.onend = () => {
        if (!cancelledRef.current) {
          setTimeout(() => speakTurn(index + 1), 350);
        }
      };
      utter.onerror = () => {
        setIsPlaying(false);
        setCurrentTurnIdx(-1);
      };

      window.speechSynthesis.speak(utter);
    };

    speakTurn(0);
  }

  async function handleGenerate(sectionType: "section3" | "section4") {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/listening/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sectionType }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate exercise");
      const newEx: ListeningExercise = json.exercise;
      setExercises((prev) => [newEx, ...prev]);
      selectExercise(newEx);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate listening"
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubmit() {
    if (!activeExercise) return;
    stopAudio();
    setSubmitting(true);
    setError(null);
    const durationSeconds = startedAt
      ? Math.round((Date.now() - startedAt) / 1000)
      : 0;
    try {
      const res = await fetch("/api/listening/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseId: activeExercise.id,
          section: activeExercise.section,
          title: activeExercise.title,
          durationSeconds,
          questions: activeExercise.questions.map((q) => ({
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
      setError(err instanceof Error ? err.message : "Submit failed");
    } finally {
      setSubmitting(false);
    }
  }

  const playDisabled =
    isPlaying || (strictExamMode && hasPlayedOnce && !graded);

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
            Listening Exam Simulator
          </h1>
          <p className="text-sm text-slate-600">
            Practice Academic dialogues &amp; lectures with IELTS-style distractors, self-corrections, and Strict Exam Mode (play once).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleGenerate("section3")}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100 disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            New AI Sec 3 Dialogue
          </button>
          <button
            onClick={() => handleGenerate("section4")}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100 disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            New AI Sec 4 Lecture
          </button>
        </div>
      </div>

      {/* Exercise Selector */}
      <div className="flex flex-wrap gap-2">
        {exercises.map((ex) => (
          <button
            key={ex.id}
            onClick={() => selectExercise(ex)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              activeExercise?.id === ex.id
                ? "border-violet-600 bg-violet-50 text-violet-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {ex.section}: {ex.title}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {activeExercise && (
        <div className="space-y-6">
          {/* Audio Player Panel */}
          <div className="rounded-xl border border-violet-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700">
                  {activeExercise.section}
                </span>
                <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                  {activeExercise.title}
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  {activeExercise.context}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={strictExamMode}
                    onChange={(e) => setStrictExamMode(e.target.checked)}
                  />
                  Strict Exam Mode (1 play)
                </label>

                <select
                  value={playbackRate}
                  onChange={(e) => setPlaybackRate(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700"
                >
                  <option value={0.85}>0.85× Slow</option>
                  <option value={1}>1.0× Exam Speed</option>
                  <option value={1.15}>1.15× Fast</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-4">
              {!isPlaying ? (
                <button
                  onClick={playAudio}
                  disabled={playDisabled}
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {hasPlayedOnce && strictExamMode && !graded
                    ? "Played Once (Exam Mode)"
                    : "Play Recording"}
                </button>
              ) : (
                <button
                  onClick={stopAudio}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                >
                  <Square className="h-4 w-4 fill-current" />
                  Stop Audio
                </button>
              )}

              <div className="flex-1 min-w-[180px]">
                <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Headphones className="h-3.5 w-3.5 text-violet-600" />
                    {isPlaying && currentTurnIdx >= 0
                      ? `Speaking: ${activeExercise.turns[currentTurnIdx]?.speaker} (segment ${currentTurnIdx + 1}/${activeExercise.turns.length})`
                      : "Read the questions below first, then press Play."}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full bg-violet-600 transition-all"
                    style={{
                      width:
                        currentTurnIdx >= 0
                          ? `${((currentTurnIdx + 1) / activeExercise.turns.length) * 100}%`
                          : hasPlayedOnce
                            ? "100%"
                            : "0%",
                    }}
                  />
                </div>
              </div>

              {(!strictExamMode || graded) && (
                <button
                  onClick={() => setShowTranscript((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Eye className="h-3.5 w-3.5" />
                  {showTranscript ? "Hide Transcript" : "Show Transcript"}
                </button>
              )}
            </div>

            {showTranscript && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
                <div className="font-bold uppercase tracking-wide text-slate-500">
                  Audio Script
                </div>
                {activeExercise.turns.map((t, i) => (
                  <p key={i} className="leading-relaxed text-slate-700">
                    <strong className="text-slate-900">{t.speaker}:</strong>{" "}
                    {t.text}
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Questions */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Comprehension Questions (Answer while listening)
            </h3>

            <div className="grid gap-3 md:grid-cols-2">
              {activeExercise.questions.map((q, idx) => {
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
                      <span className="mr-1.5 font-bold text-violet-700">
                        Q{idx + 1}.
                      </span>
                      {q.prompt}
                    </div>

                    {q.type === "short" ? (
                      <input
                        type="text"
                        disabled={Boolean(graded)}
                        value={answers[q.id] ?? ""}
                        onChange={(e) =>
                          setAnswers((prev) => ({
                            ...prev,
                            [q.id]: e.target.value,
                          }))
                        }
                        placeholder="Write word(s) or number..."
                        className="mt-2.5 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-violet-500 focus:outline-none disabled:bg-slate-50"
                      />
                    ) : (
                      <div className="mt-2.5 space-y-1.5">
                        {(q.options ?? []).map((opt) => (
                          <label
                            key={opt}
                            className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs ${
                              answers[q.id] === opt
                                ? "border-violet-500 bg-violet-50 font-semibold text-violet-900"
                                : "border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              type="radio"
                              name={q.id}
                              disabled={Boolean(graded)}
                              checked={answers[q.id] === opt}
                              onChange={() =>
                                setAnswers((prev) => ({ ...prev, [q.id]: opt }))
                              }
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
            </div>

            {!graded ? (
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Submit &amp; Calculate Listening Band
              </button>
            ) : (
              <div className="rounded-xl border border-violet-200 bg-violet-50 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    Score: {graded.correctCount}/{graded.totalCount} (
                    {graded.accuracyPct}%)
                  </div>
                  <div className="mt-1">
                    <StatusPill band={graded.overallBand} />
                  </div>
                </div>
                <BandBadge band={graded.overallBand} size="lg" />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ListeningPage() {
  return (
    <Suspense fallback={null}>
      <ListeningSimulatorContent />
    </Suspense>
  );
}
