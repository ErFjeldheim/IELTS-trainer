"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  Headphones,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  XCircle,
} from "lucide-react";
import { BandBadge, StatusPill } from "@/components/BandBadge";
import {
  markRoadmapStepComplete,
  RoadmapStepBanner,
} from "@/components/RoadmapStepBanner";
import { useTrainingMode } from "@/components/TrainingModeContext";
import { unlockAudioElement } from "@/lib/audio-unlock";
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

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function ListeningSimulatorContent() {
  const { isExamMode } = useTrainingMode();
  const searchParams = useSearchParams();
  const roadmapStepId = searchParams.get("roadmapStep");
  const requestedExerciseId = searchParams.get("exercise");
  const initialExercise =
    LISTENING_EXERCISES.find((e) => e.id === requestedExerciseId) ??
    LISTENING_EXERCISES[0];
  const autogenParam = searchParams.get("autogen");
  const autogenSection: "section1" | "section3" | "section4" | null =
    autogenParam === "section1" ||
    autogenParam === "section3" ||
    autogenParam === "section4"
      ? autogenParam
      : null;

  const [exercises, setExercises] =
    useState<ListeningExercise[]>(LISTENING_EXERCISES);
  const [selectedId, setSelectedId] = useState<string>(initialExercise.id);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [practiceStrictToggle, setPracticeStrictToggle] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [hasCompletedPlayback, setHasCompletedPlayback] = useState(false);
  const [examPreviewSeconds, setExamPreviewSeconds] = useState<number | null>(
    null
  );
  const [examReviewSeconds, setExamReviewSeconds] = useState<number | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  // Effective strict mode: always locked ON in Exam Mode, user-choice in Practice Mode
  const strictExamMode = isExamMode ? true : practiceStrictToggle;
  const effectivePlaybackRate = isExamMode ? 1.0 : playbackRate;

  // Real HTML5 audio player state
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioForExerciseId, setAudioForExerciseId] = useState<string | null>(
    null
  );
  const [turnDurations, setTurnDurations] = useState<number[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const [showTranscript, setShowTranscript] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [graded, setGraded] = useState<GradedListening | null>(null);
  const [roadmapCompleted, setRoadmapCompleted] = useState(false);
  const [nextRoadmapStep, setNextRoadmapStep] = useState<RoadmapStep | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const autogenRef = useRef(false);
  const examAutoStartedForRef = useRef<string | null>(null);
  const playAudioRef = useRef<() => Promise<void>>(async () => {});

  const activeExercise =
    exercises.find((e) => e.id === selectedId) ?? exercises[0];

  // Clean up Blob URLs on unmount
  useEffect(() => {
    return () => {
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
    };
  }, []);

  // Keep playbackRate synced live with <audio> element
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = effectivePlaybackRate;
    }
  }, [effectivePlaybackRate]);

  // Unlock the persistent <audio> element on the very first user gesture anywhere
  // on the page (including toggling Exam Mode in the Navbar) so auto-play succeeds.
  useEffect(() => {
    const onGesture = () => {
      unlockAudioElement(audioRef.current);
      window.removeEventListener("pointerdown", onGesture);
      window.removeEventListener("keydown", onGesture);
    };
    window.addEventListener("pointerdown", onGesture, { once: true });
    window.addEventListener("keydown", onGesture, { once: true });
    return () => {
      window.removeEventListener("pointerdown", onGesture);
      window.removeEventListener("keydown", onGesture);
    };
  }, []);

  // Exam Mode: auto-start 15s preview countdown & pre-fetch MP3, then auto-play at 0s
  useEffect(() => {
    if (!isExamMode || graded || hasCompletedPlayback || isPlaying || loadingAudio) {
      return;
    }
    if (!activeExercise) return;
    const key = activeExercise.id;
    if (examAutoStartedForRef.current === key) return;

    if (examPreviewSeconds === null) {
      const startTimer = setTimeout(() => {
        setExamPreviewSeconds(15);
      }, 0);
      return () => clearTimeout(startTimer);
    }

    if (examPreviewSeconds <= 0) {
      examAutoStartedForRef.current = key;
      const fireTimer = setTimeout(() => {
        void playAudioRef.current();
      }, 0);
      return () => clearTimeout(fireTimer);
    }

    const id = setInterval(() => {
      setExamPreviewSeconds((prev) =>
        prev !== null && prev > 0 ? prev - 1 : 0
      );
    }, 1000);
    return () => clearInterval(id);
  }, [
    isExamMode,
    graded,
    hasCompletedPlayback,
    isPlaying,
    loadingAudio,
    activeExercise,
    examPreviewSeconds,
  ]);

  // Exam Mode: 20-second answer check countdown after recording finishes -> auto-submit!
  const handleSubmitRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!isExamMode || examReviewSeconds === null || graded || submitting) return;
    if (examReviewSeconds <= 0) {
      handleSubmitRef.current();
      return;
    }
    const id = setInterval(() => {
      setExamReviewSeconds((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [isExamMode, examReviewSeconds, graded, submitting]);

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
        if (!res.ok)
          throw new Error(json.error || "Failed to generate exercise");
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

  const currentTurnIdx = useMemo(() => {
    if (!isPlaying && currentTime <= 0) return -1;
    if (!activeExercise || turnDurations.length === 0) return -1;
    const totalEstimated = turnDurations.reduce((a, b) => a + b, 0);
    const scale =
      duration > 0 && totalEstimated > 0 ? duration / totalEstimated : 1;
    let acc = 0;
    for (let i = 0; i < turnDurations.length; i++) {
      acc += turnDurations[i] * scale;
      if (currentTime <= acc) return i;
    }
    return Math.min(activeExercise.turns.length - 1, turnDurations.length - 1);
  }, [isPlaying, currentTime, duration, turnDurations, activeExercise]);

  function resetAudioState() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setAudioUrl(null);
    setAudioForExerciseId(null);
    setTurnDurations([]);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setHasCompletedPlayback(false);
    setExamPreviewSeconds(null);
    setExamReviewSeconds(null);
    setAutoplayBlocked(false);
    examAutoStartedForRef.current = null;
  }

  function selectExercise(ex: ListeningExercise) {
    resetAudioState();
    setSelectedId(ex.id);
    setAnswers({});
    setShowTranscript(false);
    setGraded(null);
    setError(null);
    setStartedAt(null);
  }

  async function playAudio() {
    if (!activeExercise) return;
    if (strictExamMode && hasCompletedPlayback && !graded) {
      return;
    }

    setError(null);
    setAutoplayBlocked(false);
    setExamPreviewSeconds(null);
    examAutoStartedForRef.current = activeExercise.id;
    if (!startedAt) setStartedAt(Date.now());

    // If audio is already fetched for this exercise, play / resume immediately
    if (audioUrl && audioForExerciseId === activeExercise.id && audioRef.current) {
      try {
        audioRef.current.muted = false;
        audioRef.current.playbackRate = effectivePlaybackRate;
        await audioRef.current.play();
        setIsPlaying(true);
      } catch (err) {
        if (err instanceof DOMException && err.name === "NotAllowedError") {
          setAutoplayBlocked(true);
        } else {
          setError(
            err instanceof Error
              ? `Could not start audio playback: ${err.message}`
              : "Could not start audio playback."
          );
        }
      }
      return;
    }

    // Fetch synthesized British neural MP3 from server
    setLoadingAudio(true);
    try {
      const res = await fetch("/api/listening/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ turns: activeExercise.turns }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || `Audio request failed (${res.status})`);
      }

      const durationsHeader = res.headers.get("X-Turn-Durations");
      let parsedDurations: number[] = [];
      if (durationsHeader) {
        try {
          parsedDurations = JSON.parse(durationsHeader);
        } catch {
          parsedDurations = [];
        }
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
      audioUrlRef.current = url;
      setAudioUrl(url);
      setAudioForExerciseId(activeExercise.id);
      setTurnDurations(parsedDurations);
      setCurrentTime(0);

      const audioEl = audioRef.current;
      if (audioEl) {
        audioEl.muted = false;
        audioEl.src = url;
        audioEl.playbackRate = effectivePlaybackRate;
        audioEl.load();
        try {
          await audioEl.play();
          setIsPlaying(true);
        } catch (playErr) {
          if (
            playErr instanceof DOMException &&
            playErr.name === "NotAllowedError"
          ) {
            setAutoplayBlocked(true);
          } else {
            throw playErr;
          }
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load listening recording. Please try again."
      );
      setIsPlaying(false);
    } finally {
      setLoadingAudio(false);
    }
  }

  function pauseAudio() {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
  }

  function stopAudio() {
    if (audioRef.current) {
      audioRef.current.pause();
      if (audioRef.current.currentTime > 2 && strictExamMode && !graded) {
        setHasCompletedPlayback(true);
      }
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentTime(0);
  }

  function handleSeek(e: React.MouseEvent<HTMLDivElement>) {
    if (strictExamMode && !graded) return;
    if (!audioRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left) / rect.width)
    );
    audioRef.current.currentTime = ratio * duration;
    setCurrentTime(ratio * duration);
  }

  async function handleGenerate(
    sectionType: "section1" | "section3" | "section4"
  ) {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/listening/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sectionType }),
      });
      const json = await res.json();
      if (!res.ok)
        throw new Error(json.error || "Failed to generate exercise");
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
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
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

  useEffect(() => {
    handleSubmitRef.current = () => {
      void handleSubmit();
    };
    playAudioRef.current = async () => {
      await playAudio();
    };
  });

  const progressPct =
    duration > 0
      ? Math.min(100, Math.max(0, (currentTime / duration) * 100))
      : hasCompletedPlayback
        ? 100
        : 0;

  const playDisabled =
    loadingAudio || (strictExamMode && hasCompletedPlayback && !graded);

  const canSeek = (!strictExamMode || Boolean(graded)) && duration > 0;

  return (
    <div className="space-y-6">
      {/* Hidden native HTML5 audio element driven by real neural MP3 */}
      <audio
        ref={audioRef}
        preload="auto"
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          if (!el.src.startsWith("blob:")) return;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setDuration(el.duration);
          }
          el.playbackRate = effectivePlaybackRate;
        }}
        onDurationChange={(e) => {
          const el = e.currentTarget;
          if (!el.src.startsWith("blob:")) return;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setDuration(el.duration);
          }
        }}
        onTimeUpdate={(e) => {
          if (!e.currentTarget.src.startsWith("blob:")) return;
          setCurrentTime(e.currentTarget.currentTime);
        }}
        onPlay={(e) => {
          if (!e.currentTarget.src.startsWith("blob:")) return;
          setIsPlaying(true);
          setAutoplayBlocked(false);
        }}
        onPause={(e) => {
          if (!e.currentTarget.src.startsWith("blob:")) return;
          setIsPlaying(false);
        }}
        onEnded={(e) => {
          if (!e.currentTarget.src.startsWith("blob:")) return;
          setIsPlaying(false);
          setHasCompletedPlayback(true);
          if (duration > 0) setCurrentTime(duration);
          if (isExamMode && !graded) {
            setExamReviewSeconds(20);
          }
        }}
        onError={(e) => {
          if (!e.currentTarget.src.startsWith("blob:")) return;
          setIsPlaying(false);
          setError("Audio playback encountered an error. Click Play Recording to retry.");
        }}
      />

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
            Multi-accent neural audio (British, Australian &amp; North American) across Section 1 Form/Spelling, Section 3 Discussions, and Section 4 Lectures.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleGenerate("section1")}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100 disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            New AI Sec 1 Form
          </button>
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
                <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700">
                  <Volume2 className="h-3 w-3" />
                  {activeExercise.section} · Multi-Accent Neural Audio
                </span>
                <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                  {activeExercise.title}
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  {activeExercise.context}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {isExamMode ? (
                  <span className="rounded-full bg-rose-100 px-3 py-1 font-bold text-rose-700">
                    {examReviewSeconds !== null && !graded
                      ? `Exam Mode · Auto-submitting in ${examReviewSeconds}s`
                      : examPreviewSeconds !== null &&
                          examPreviewSeconds > 0 &&
                          !isPlaying &&
                          !hasCompletedPlayback
                        ? `Exam Mode · Audio auto-starts in ${examPreviewSeconds}s`
                        : "Exam Mode · 1 Play · 1.0× Locked · Auto-Submits"}
                  </span>
                ) : (
                  <>
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={practiceStrictToggle}
                        onChange={(e) =>
                          setPracticeStrictToggle(e.target.checked)
                        }
                      />
                      1-Play Drill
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
                  </>
                )}
              </div>
            </div>

            {isExamMode && autoplayBlocked && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                <span className="font-semibold">
                  Your browser blocked automatic audio playback because the page had no prior click.
                </span>
                <button
                  type="button"
                  onClick={() => void playAudio()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 animate-pulse"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Start Exam Audio Now
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-4">
              {loadingAudio ? (
                <button
                  disabled
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white opacity-80"
                >
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Preparing Audio...
                </button>
              ) : !isPlaying ? (
                <button
                  onClick={playAudio}
                  disabled={playDisabled}
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {hasCompletedPlayback && strictExamMode && !graded
                    ? "Played Once (Exam Mode)"
                    : currentTime > 0 && currentTime < duration
                      ? "Resume Recording"
                      : hasCompletedPlayback
                        ? "Replay Recording"
                        : "Play Recording"}
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  {(!strictExamMode || graded) && (
                    <button
                      onClick={pauseAudio}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      <Pause className="h-4 w-4" />
                      Pause
                    </button>
                  )}
                  <button
                    onClick={stopAudio}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600"
                  >
                    <Square className="h-4 w-4 fill-current" />
                    Stop
                  </button>
                </div>
              )}

              {(!strictExamMode || graded) && audioUrl && !isPlaying && currentTime > 0 && (
                <button
                  onClick={() => {
                    if (audioRef.current) {
                      audioRef.current.currentTime = 0;
                      setCurrentTime(0);
                    }
                  }}
                  title="Restart from 00:00"
                  className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}

              <div className="flex-1 min-w-[200px]">
                <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5 gap-2">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Headphones className="h-3.5 w-3.5 text-violet-600 shrink-0" />
                    {loadingAudio
                      ? "Synthesizing multi-speaker British audio..."
                      : isPlaying && currentTurnIdx >= 0
                        ? `Speaking: ${activeExercise.turns[currentTurnIdx]?.speaker} (part ${currentTurnIdx + 1}/${activeExercise.turns.length})`
                        : hasCompletedPlayback
                          ? "Recording finished — review and submit your answers."
                          : "Read the questions below first, then press Play."}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums shrink-0">
                    {formatClock(currentTime)} / {formatClock(duration)}
                  </span>
                </div>
                <div
                  onClick={handleSeek}
                  role={canSeek ? "slider" : undefined}
                  aria-label="Audio progress"
                  aria-valuenow={Math.round(progressPct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className={`h-2.5 w-full overflow-hidden rounded-full bg-slate-200 ${
                    canSeek ? "cursor-pointer" : ""
                  }`}
                >
                  <div
                    className="h-full bg-violet-600 transition-[width] duration-150"
                    style={{ width: `${progressPct}%` }}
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
                  <p
                    key={i}
                    className={`leading-relaxed rounded px-2 py-1 ${
                      isPlaying && currentTurnIdx === i
                        ? "bg-violet-100 text-violet-950 font-medium"
                        : "text-slate-700"
                    }`}
                  >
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
                        spellCheck={!isExamMode}
                        autoCorrect={isExamMode ? "off" : "on"}
                        autoComplete="off"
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
