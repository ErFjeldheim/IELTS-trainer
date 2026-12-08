"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BookmarkPlus,
  Check,
  Clock,
  Loader2,
  Mic,
  Send,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import { BandBadge, StatusPill } from "@/components/BandBadge";
import {
  markRoadmapStepComplete,
  RoadmapStepBanner,
} from "@/components/RoadmapStepBanner";
import { useTrainingMode } from "@/components/TrainingModeContext";
import { SPEAKING_PROMPTS, type SpeakingPrompt } from "@/lib/ielts-content";
import type { RoadmapStep } from "@/lib/roadmap";

interface SpeakingEvaluation {
  overallBand: number;
  transcript: string;
  wordCount: number;
  durationSeconds: number;
  wpm: number | null;
  provider: string;
  model: string;
  whisperModel: string | null;
  nativeAudioGraded?: boolean;
  criteria: {
    fluencyCoherence: { band: number; comment: string };
    lexicalResource: { band: number; comment: string };
    grammaticalRange: { band: number; comment: string };
    pronunciationDelivery: { band: number; comment: string };
  };
  examinerSummary: string;
  strengths: string[];
  priorityImprovements: string[];
  corrections: Array<{ original: string; improved: string; reason: string }>;
  naturalUpgrades: Array<{
    basic: string;
    naturalBand7: string;
    example: string;
  }>;
  modelAnswer: string;
}

function SpeakingStudioContent() {
  const { isExamMode } = useTrainingMode();
  const searchParams = useSearchParams();
  const roadmapStepId = searchParams.get("roadmapStep");
  const rawPart = searchParams.get("part");
  const initialPart: "part1" | "part2" | "part3" =
    rawPart === "part1" || rawPart === "part2" || rawPart === "part3"
      ? rawPart
      : "part2";
  const requestedPromptId = searchParams.get("prompt");
  const initialPromptObj =
    SPEAKING_PROMPTS.find(
      (p) => p.id === requestedPromptId && p.part === initialPart
    ) ??
    SPEAKING_PROMPTS.find((p) => p.part === initialPart) ??
    SPEAKING_PROMPTS[1];
  const shouldAutogen = searchParams.get("autogen") === "1";

  const [part, setPart] = useState<"part1" | "part2" | "part3">(initialPart);
  const [prompts, setPrompts] = useState<SpeakingPrompt[]>(SPEAKING_PROMPTS);
  const [selectedId, setSelectedId] = useState<string>(initialPromptObj.id);
  const [prepNotes, setPrepNotes] = useState("");
  const [prepSecondsLeft, setPrepSecondsLeft] = useState(
    initialPromptObj.prepSeconds
  );
  const [prepRunning, setPrepRunning] = useState(false);

  // Audio recording state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [manualTranscript, setManualTranscript] = useState("");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const autogenRef = useRef(false);

  const [generating, setGenerating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<SpeakingEvaluation | null>(null);
  const [roadmapCompleted, setRoadmapCompleted] = useState(false);
  const [nextRoadmapStep, setNextRoadmapStep] = useState<RoadmapStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedVocab, setSavedVocab] = useState<Record<string, boolean>>({});
  const examAutoStopRef = useRef(false);
  const startRecordingRef = useRef<() => void>(() => {});
  const stopRecordingRef = useRef<() => void>(() => {});
  const autoEvaluateAfterStopRef = useRef(false);
  const handleEvaluateBlobRef = useRef<(blob: Blob) => void>(() => {});

  const filteredPrompts = useMemo(
    () => prompts.filter((p) => p.part === part),
    [prompts, part]
  );

  const activePrompt = useMemo(
    () => filteredPrompts.find((p) => p.id === selectedId) ?? filteredPrompts[0],
    [filteredPrompts, selectedId]
  );

  useEffect(() => {
    if (!shouldAutogen || autogenRef.current) return;
    autogenRef.current = true;
    let active = true;
    fetch("/api/speaking/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ part: initialPart }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to generate topic");
        if (active && json.prompt) {
          const newPrompt: SpeakingPrompt = json.prompt;
          setPrompts((prev) => [newPrompt, ...prev]);
          setSelectedId(newPrompt.id);
          setPrepSecondsLeft(newPrompt.prepSeconds);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to generate topic"
          );
        }
      });
    return () => {
      active = false;
    };
  }, [shouldAutogen, initialPart]);

  const activePrepRunning = isExamMode
    ? !recording && !audioBlob && !evaluation && prepSecondsLeft > 0
    : prepRunning;

  useEffect(() => {
    if (!activePrepRunning) return;
    const id = setInterval(() => {
      setPrepSecondsLeft((s) => {
        if (s <= 1) {
          setPrepRunning(false);
          if (isExamMode) {
            setTimeout(() => startRecordingRef.current(), 0);
          }
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [activePrepRunning, isExamMode]);

  useEffect(() => {
    if (!recording) return;
    const maxSpeak = activePrompt?.speakSeconds ?? 120;
    const id = setInterval(() => {
      setRecordSeconds((s) => {
        const next = s + 1;
        if (isExamMode && next >= maxSpeak && !examAutoStopRef.current) {
          examAutoStopRef.current = true;
          autoEvaluateAfterStopRef.current = true;
          setTimeout(() => stopRecordingRef.current(), 0);
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [recording, isExamMode, activePrompt]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  function switchPart(next: "part1" | "part2" | "part3") {
    setPart(next);
    const first = prompts.find((p) => p.part === next);
    if (first) {
      setSelectedId(first.id);
      setPrepSecondsLeft(first.prepSeconds);
    }
    setPrepRunning(false);
    setEvaluation(null);
    setError(null);
  }

  const [examinerPlaying, setExaminerPlaying] = useState(false);
  const examinerAudioRef = useRef<HTMLAudioElement | null>(null);

  async function readQuestionsAloud() {
    if (!activePrompt) return;
    setExaminerPlaying(true);
    try {
      if (examinerAudioRef.current) {
        examinerAudioRef.current.pause();
      }
      const res = await fetch("/api/listening/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          turns: [
            {
              speaker: "Examiner",
              role: "lecturer",
              text: activePrompt.questions.join(". ").replace(/•/g, ""),
            },
          ],
        }),
      });
      if (!res.ok) throw new Error("Examiner audio unavailable");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      examinerAudioRef.current = audio;
      audio.onended = () => {
        setExaminerPlaying(false);
        URL.revokeObjectURL(url);
      };
      audio.onerror = () => {
        setExaminerPlaying(false);
        URL.revokeObjectURL(url);
      };
      await audio.play();
    } catch {
      setExaminerPlaying(false);
    }
  }

  async function startRecording() {
    setError(null);
    setEvaluation(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        setAudioBlob(blob);
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
        if (autoEvaluateAfterStopRef.current) {
          autoEvaluateAfterStopRef.current = false;
          handleEvaluateBlobRef.current(blob);
        }
      };

      mediaRecorderRef.current = recorder;
      examAutoStopRef.current = false;
      setRecordSeconds(0);
      setAudioBlob(null);
      recorder.start();
      setRecording(true);
    } catch {
      setError(
        "Microphone permission denied or unavailable. You can still type or dictate your transcript in the box below."
      );
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  }

  async function handleGenerateTopic() {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/speaking/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ part }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate topic");
      const newPrompt: SpeakingPrompt = json.prompt;
      setPrompts((prev) => [newPrompt, ...prev]);
      setSelectedId(newPrompt.id);
      setPrepSecondsLeft(newPrompt.prepSeconds);
      setEvaluation(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate topic");
    } finally {
      setGenerating(false);
    }
  }

  async function handleEvaluate(overrideBlob?: Blob) {
    if (!activePrompt) return;
    setEvaluating(true);
    setError(null);
    setEvaluation(null);

    try {
      const formData = new FormData();
      formData.append("part", activePrompt.part);
      formData.append("title", activePrompt.title);
      formData.append("prompt", activePrompt.questions.join("\n"));
      formData.append("durationSeconds", String(recordSeconds));

      const blobToUse = overrideBlob ?? audioBlob;
      if (blobToUse) {
        const ext = blobToUse.type.includes("mp4") ? "m4a" : "webm";
        formData.append(
          "audio",
          new File([blobToUse], `speaking.${ext}`, { type: blobToUse.type })
        );
      } else if (manualTranscript.trim()) {
        formData.append("transcript", manualTranscript.trim());
      } else {
        throw new Error("Please record audio or type a transcript first.");
      }

      const res = await fetch("/api/speaking/evaluate", {
        method: "POST",
        body: formData,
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
      setError(
        err instanceof Error ? err.message : "Failed to evaluate speaking"
      );
    } finally {
      setEvaluating(false);
    }
  }

  useEffect(() => {
    startRecordingRef.current = () => {
      void startRecording();
    };
    stopRecordingRef.current = () => {
      stopRecording();
    };
    handleEvaluateBlobRef.current = (blob: Blob) => {
      void handleEvaluate(blob);
    };
  });

  async function savePhrase(item: {
    basic: string;
    naturalBand7: string;
    example: string;
  }) {
    try {
      const res = await fetch("/api/vocab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          term: item.naturalBand7,
          partOfSpeech: "speaking phrase",
          definition: `Natural spoken upgrade for "${item.basic}"`,
          example: item.example,
          upgradeFrom: item.basic,
          category: "speaking",
        }),
      });
      if (res.ok) {
        setSavedVocab((prev) => ({ ...prev, [item.naturalBand7]: true }));
      }
    } catch {
      // ignore
    }
  }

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
          <h1 className="text-2xl font-bold text-slate-900">Speaking Studio</h1>
          <p className="text-sm text-slate-600">
            Record directly in your browser · Transcribed via Groq Whisper &amp; graded by an AI IELTS Examiner.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            {(["part1", "part2", "part3"] as const).map((p) => (
              <button
                key={p}
                onClick={() => switchPart(p)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold uppercase transition ${
                  part === p
                    ? "bg-emerald-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {p.replace("part", "Part ")}
              </button>
            ))}
          </div>

          <button
            onClick={handleGenerateTopic}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            New AI Topic
          </button>
        </div>
      </div>

      {/* Topic Selector */}
      <div className="flex flex-wrap gap-2">
        {filteredPrompts.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              setSelectedId(p.id);
              setPrepSecondsLeft(p.prepSeconds);
              setPrepRunning(false);
              setEvaluation(null);
            }}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              activePrompt?.id === p.id
                ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {p.title}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left: Cue Card / Examiner Prompt */}
        {activePrompt && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  {activePrompt.topic}
                </span>
                <h2 className="mt-2 text-lg font-bold text-slate-900">
                  {activePrompt.title}
                </h2>
              </div>
              <button
                onClick={readQuestionsAloud}
                disabled={examinerPlaying}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {examinerPlaying ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-emerald-600" />
                )}
                {examinerPlaying ? "Speaking..." : "Hear Examiner"}
              </button>
            </div>

            <p className="text-xs text-slate-500">{activePrompt.instructions}</p>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              {activePrompt.questions.map((q, idx) => (
                <p
                  key={idx}
                  className={
                    idx === 0 && activePrompt.part === "part2"
                      ? "text-sm font-bold text-slate-900"
                      : "text-sm text-slate-700"
                  }
                >
                  {q}
                </p>
              ))}
            </div>

            {/* Part 2 Prep Timer & Scratchpad */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Preparation Scratchpad ({activePrompt.prepSeconds}s prep)
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-700">
                    {prepSecondsLeft}s
                  </span>
                  <button
                    onClick={() => {
                      if (prepSecondsLeft === 0)
                        setPrepSecondsLeft(activePrompt.prepSeconds);
                      setPrepRunning((r) => !r);
                    }}
                    className="rounded border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    {prepRunning ? "Pause" : "Start Prep Timer"}
                  </button>
                </div>
              </div>
              <textarea
                value={prepNotes}
                onChange={(e) => setPrepNotes(e.target.value)}
                rows={3}
                placeholder="Jot down keywords, tense reminders, and 2–3 Band 7 collocations before you speak..."
                className="w-full rounded-lg border border-slate-200 p-2.5 text-xs"
              />
            </div>

            {!isExamMode && (
              <div className="rounded-lg bg-emerald-50/70 p-3.5">
                <div className="text-xs font-semibold text-emerald-900">
                  Band 6.5+ Speaking Tips (Practice Mode)
                </div>
                <ul className="mt-1 space-y-1 text-xs text-emerald-900/80 list-disc pl-4">
                  {activePrompt.band65Tips.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Right: Recorder & Transcript */}
        <div className="flex flex-col justify-between space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center">
              <div className="flex items-center justify-center gap-2 text-xs font-semibold text-slate-600">
                <Clock className="h-4 w-4" />
                Target Speaking Time: {activePrompt?.speakSeconds ?? 120}s
              </div>

              <div className="my-4 font-mono text-3xl font-extrabold text-slate-900">
                {String(Math.floor(recordSeconds / 60)).padStart(2, "0")}:
                {String(recordSeconds % 60).padStart(2, "0")}
              </div>

              {!recording ? (
                <button
                  onClick={startRecording}
                  className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-rose-700"
                >
                  <Mic className="h-4 w-4" />
                  Start Recording
                </button>
              ) : (
                <button
                  onClick={stopRecording}
                  className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-3 text-sm font-bold text-white shadow-sm animate-pulse dark:bg-slate-700 dark:hover:bg-slate-600"
                >
                  <Square className="h-4 w-4 fill-current" />
                  Stop Recording
                </button>
              )}

              {audioUrl && (
                <div className="mt-4">
                  <audio src={audioUrl} controls className="mx-auto w-full max-w-sm" />
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">
                Optional Manual Transcript Fallback (only used if no audio recorded)
              </label>
              <textarea
                value={manualTranscript}
                onChange={(e) => setManualTranscript(e.target.value)}
                rows={4}
                placeholder="No microphone handy? Type your spoken response here to still get full IELTS Speaking feedback..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-xs"
              />
            </div>
          </div>

          <div className="space-y-3">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <button
              onClick={() => void handleEvaluate()}
              disabled={evaluating || (!audioBlob && !manualTranscript.trim())}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {evaluating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Transcribing &amp; Grading Speaking...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Transcribe &amp; Evaluate Speaking
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Speaking Evaluation Result */}
      {evaluation && (
        <section className="space-y-5 rounded-2xl border border-emerald-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                <span>
                  Speaking Report · {evaluation.provider} ({evaluation.model})
                  {evaluation.whisperModel ? ` + ${evaluation.whisperModel}` : ""}
                </span>
                {evaluation.nativeAudioGraded && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 normal-case">
                    Native Audio Pronunciation Graded ✓
                  </span>
                )}
              </div>
              <h2 className="mt-1 text-xl font-bold text-slate-900">
                Examiner Feedback
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-600">
                {evaluation.examinerSummary}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <BandBadge band={evaluation.overallBand} size="lg" />
              <StatusPill band={evaluation.overallBand} />
              <div className="text-xs text-slate-500">
                {evaluation.wordCount} words
                {evaluation.wpm ? ` · ${evaluation.wpm} WPM` : ""}
              </div>
            </div>
          </div>

          {/* Verbatim Transcript */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Verbatim Transcript
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
              {evaluation.transcript}
            </p>
          </div>

          {/* 4 Criteria */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Fluency & Coherence",
                data: evaluation.criteria.fluencyCoherence,
              },
              {
                label: "Lexical Resource",
                data: evaluation.criteria.lexicalResource,
              },
              {
                label: "Grammatical Range",
                data: evaluation.criteria.grammaticalRange,
              },
              {
                label: "Pronunciation & Delivery",
                data: evaluation.criteria.pronunciationDelivery,
              },
            ].map((c) => (
              <div
                key={c.label}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">
                    {c.label}
                  </span>
                  <BandBadge band={c.data.band} size="sm" />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {c.data.comment}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <h3 className="text-sm font-bold text-emerald-900">Strengths</h3>
              <ul className="mt-2 space-y-1 text-xs text-emerald-900 list-disc pl-4">
                {evaluation.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <h3 className="text-sm font-bold text-amber-900">
                Priority Fixes for Band 6.5+
              </h3>
              <ul className="mt-2 space-y-1 text-xs text-amber-950 list-disc pl-4">
                {evaluation.priorityImprovements.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          </div>

          {evaluation.corrections.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900">
                Spoken Grammar Corrections
              </h3>
              {evaluation.corrections.map((c, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 p-3 text-xs space-y-1"
                >
                  <div className="text-rose-700 line-through">{c.original}</div>
                  <div className="font-semibold text-emerald-700">
                    → {c.improved}
                  </div>
                  <div className="text-slate-600">{c.reason}</div>
                </div>
              ))}
            </div>
          )}

          {evaluation.naturalUpgrades.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-bold text-slate-900">
                Natural Band 7+ Spoken Expressions
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {evaluation.naturalUpgrades.map((u, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col justify-between rounded-lg border border-slate-200 p-3.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400">{u.basic}</span>
                        <span>→</span>
                        <span className="font-bold text-emerald-700">
                          {u.naturalBand7}
                        </span>
                      </div>
                      <p className="mt-1 italic text-slate-600">
                        &ldquo;{u.example}&rdquo;
                      </p>
                    </div>
                    <button
                      onClick={() => savePhrase(u)}
                      disabled={savedVocab[u.naturalBand7]}
                      className="mt-2 inline-flex w-fit items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-60"
                    >
                      {savedVocab[u.naturalBand7] ? (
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

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
            <h3 className="text-sm font-bold text-emerald-950">
              Band 7.0+ Natural Spoken Model Answer
            </h3>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-800">
              {evaluation.modelAnswer}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

export default function SpeakingPage() {
  return (
    <Suspense fallback={null}>
      <SpeakingStudioContent />
    </Suspense>
  );
}
