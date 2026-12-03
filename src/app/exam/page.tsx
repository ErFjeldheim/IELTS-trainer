"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Headphones,
  Loader2,
  Mic,
  PenTool,
  Play,
  ShieldAlert,
  Sparkles,
  Square,
  Trophy,
  Volume2,
} from "lucide-react";
import { BandBadge, StatusPill } from "@/components/BandBadge";
import { formatTask1DataSummary, Task1Visual } from "@/components/Task1Visual";
import {
  LISTENING_EXERCISES,
  READING_PASSAGES,
  SPEAKING_PROMPTS,
  WRITING_PROMPTS,
  type ListeningExercise,
  type ReadingPassage,
  type SpeakingPrompt,
  type WritingPrompt,
} from "@/lib/ielts-content";
import {
  calculateWritingCombinedBand,
  countWords,
  evaluateExamOutcome,
  MIN_SUBTEST_BAND,
  TARGET_OVERALL_BAND,
} from "@/lib/ielts-scoring";

type ExamStage =
  | "lobby"
  | "listening"
  | "reading"
  | "writing1"
  | "writing2"
  | "speaking"
  | "results";

type TimingPreset = "official" | "express";
type ListeningSubPhase = "preview" | "playing" | "review";
type SpeakingSubPhase = "prep" | "recording";

interface TimingConfig {
  label: string;
  description: string;
  listeningPreviewSec: number;
  listeningReviewSec: number;
  readingSec: number;
  writing1Sec: number;
  writing2Sec: number;
  speakingPrepSec: number;
  speakingSpeakSec: number;
}

const TIMING_PRESETS: Record<TimingPreset, TimingConfig> = {
  official: {
    label: "Official IELTS Timing",
    description: "Real exam clock (~85 min): 15m Reading · 20m Task 1 · 40m Task 2 · 1m/2m Speaking",
    listeningPreviewSec: 15,
    listeningReviewSec: 20,
    readingSec: 15 * 60,
    writing1Sec: 20 * 60,
    writing2Sec: 40 * 60,
    speakingPrepSec: 60,
    speakingSpeakSec: 120,
  },
  express: {
    label: "Express High-Pressure Drill",
    description: "Tight full-cycle mock (~28 min): 5m Reading · 7m Task 1 · 12m Task 2 · 30s/60s Speaking",
    listeningPreviewSec: 10,
    listeningReviewSec: 15,
    readingSec: 5 * 60,
    writing1Sec: 7 * 60,
    writing2Sec: 12 * 60,
    speakingPrepSec: 30,
    speakingSpeakSec: 60,
  },
};

interface StageResult {
  band: number;
  summary: string;
  detail?: string;
}

interface ExamResults {
  listening: StageResult;
  reading: StageResult;
  writing1: StageResult;
  writing2: StageResult;
  speaking: StageResult;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function ExamSimulatorPage() {
  const [stage, setStage] = useState<ExamStage>("lobby");
  const [preset, setPreset] = useState<TimingPreset>("official");
  const [useAiFresh, setUseAiFresh] = useState(false);
  const [preparingExam, setPreparingExam] = useState(false);
  const [micStatus, setMicStatus] = useState<"unknown" | "granted" | "denied">(
    "unknown"
  );
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [transitionNotice, setTransitionNotice] = useState<string | null>(null);

  // Active exam materials
  const [listeningEx, setListeningEx] = useState<ListeningExercise>(
    LISTENING_EXERCISES[0]
  );
  const [readingPassage, setReadingPassage] = useState<ReadingPassage>(
    READING_PASSAGES[0]
  );
  const [writing1Prompt, setWriting1Prompt] = useState<WritingPrompt>(
    WRITING_PROMPTS.find((p) => p.taskType === "task1") ?? WRITING_PROMPTS[0]
  );
  const [writing2Prompt, setWriting2Prompt] = useState<WritingPrompt>(
    WRITING_PROMPTS.find((p) => p.taskType === "task2") ?? WRITING_PROMPTS[3]
  );
  const [speakingPrompt, setSpeakingPrompt] = useState<SpeakingPrompt>(
    SPEAKING_PROMPTS.find((p) => p.part === "part2") ?? SPEAKING_PROMPTS[1]
  );

  // Stage inputs
  const [listeningAnswers, setListeningAnswers] = useState<Record<string, string>>({});
  const [readingAnswers, setReadingAnswers] = useState<Record<string, string>>({});
  const [writing1Essay, setWriting1Essay] = useState("");
  const [writing2Essay, setWriting2Essay] = useState("");
  const [speakingNotes, setSpeakingNotes] = useState("");
  const [speakingManualTranscript, setSpeakingManualTranscript] = useState("");

  // Sub-phase & timers
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [stageBusy, setStageBusy] = useState(false);
  const [listeningPhase, setListeningPhase] =
    useState<ListeningSubPhase>("preview");
  const [listeningAudioReady, setListeningAudioReady] = useState(false);
  const [listeningNeedsTap, setListeningNeedsTap] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [speakingPhase, setSpeakingPhase] = useState<SpeakingSubPhase>("prep");
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  // Results accumulated across sections
  const [results, setResults] = useState<Partial<ExamResults>>({});

  // Refs for clean async callbacks & timers
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const examinerAudioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const submittingRef = useRef(false);

  // Latest-state refs so timer expirations always submit fresh inputs
  const listeningAnswersRef = useRef(listeningAnswers);
  const readingAnswersRef = useRef(readingAnswers);
  const writing1EssayRef = useRef(writing1Essay);
  const writing2EssayRef = useRef(writing2Essay);
  const speakingManualRef = useRef(speakingManualTranscript);
  const recordingSecondsRef = useRef(recordingSeconds);

  useEffect(() => {
    listeningAnswersRef.current = listeningAnswers;
    readingAnswersRef.current = readingAnswers;
    writing1EssayRef.current = writing1Essay;
    writing2EssayRef.current = writing2Essay;
    speakingManualRef.current = speakingManualTranscript;
    recordingSecondsRef.current = recordingSeconds;
  }, [
    listeningAnswers,
    readingAnswers,
    writing1Essay,
    writing2Essay,
    speakingManualTranscript,
    recordingSeconds,
  ]);

  const timing = TIMING_PRESETS[preset];

  useEffect(() => {
    return () => {
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      if (examinerAudioRef.current) examinerAudioRef.current.pause();
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  async function checkMicrophone() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicStatus("granted");
    } catch {
      setMicStatus("denied");
    }
  }

  const startSpeakingRecording = useCallback(async () => {
    setSpeakingPhase("recording");
    setSecondsLeft(timing.speakingSpeakSec);
    setRecordingSeconds(0);
    audioChunksRef.current = [];

    if (examinerAudioRef.current) {
      examinerAudioRef.current.pause();
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMicStatus("granted");
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
    } catch {
      setMicStatus("denied");
    }
  }, [timing.speakingSpeakSec]);

  const beginListeningStage = useCallback(
    async (exercise: ListeningExercise, cfg: TimingConfig) => {
      setStage("listening");
      setListeningPhase("preview");
      setSecondsLeft(cfg.listeningPreviewSec);
      setListeningAudioReady(false);
      setListeningNeedsTap(false);
      setAudioCurrentTime(0);
      setAudioDuration(0);

      // Pre-fetch neural British MP3 while the candidate previews questions
      try {
        const res = await fetch("/api/listening/audio", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ turns: exercise.turns }),
        });
        if (!res.ok) throw new Error("Failed to synthesize listening audio");
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = url;
        if (audioRef.current) {
          audioRef.current.src = url;
          audioRef.current.playbackRate = 1.0;
          audioRef.current.load();
        }
        setListeningAudioReady(true);
      } catch (err) {
        setGlobalError(
          err instanceof Error
            ? err.message
            : "Could not load Listening audio."
        );
      }
    },
    []
  );

  const startExam = async () => {
    setPreparingExam(true);
    setGlobalError(null);
    setResults({});
    setListeningAnswers({});
    setReadingAnswers({});
    setWriting1Essay("");
    setWriting2Essay("");
    setSpeakingNotes("");
    setSpeakingManualTranscript("");
    submittingRef.current = false;

    let chosenListening =
      LISTENING_EXERCISES[
        Math.floor(Math.random() * LISTENING_EXERCISES.length)
      ];
    let chosenReading =
      READING_PASSAGES[Math.floor(Math.random() * READING_PASSAGES.length)];
    const t1Pool = WRITING_PROMPTS.filter((p) => p.taskType === "task1");
    const t2Pool = WRITING_PROMPTS.filter((p) => p.taskType === "task2");
    const sp2Pool = SPEAKING_PROMPTS.filter((p) => p.part === "part2");
    let chosenW1 = t1Pool[Math.floor(Math.random() * t1Pool.length)];
    let chosenW2 = t2Pool[Math.floor(Math.random() * t2Pool.length)];
    let chosenSp = sp2Pool[Math.floor(Math.random() * sp2Pool.length)];

    try {
      if (useAiFresh) {
        const [lsRes, rdRes, w1Res, w2Res, spRes] = await Promise.all([
          fetch("/api/listening/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sectionType: "section4" }),
          }),
          fetch("/api/reading/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          }),
          fetch("/api/writing/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ taskType: "task1" }),
          }),
          fetch("/api/writing/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ taskType: "task2" }),
          }),
          fetch("/api/speaking/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ part: "part2" }),
          }),
        ]);

        if (lsRes.ok) chosenListening = (await lsRes.json()).exercise;
        if (rdRes.ok) chosenReading = (await rdRes.json()).passage;
        if (w1Res.ok) chosenW1 = (await w1Res.json()).prompt;
        if (w2Res.ok) chosenW2 = (await w2Res.json()).prompt;
        if (spRes.ok) chosenSp = (await spRes.json()).prompt;
      }

      setListeningEx(chosenListening);
      setReadingPassage(chosenReading);
      setWriting1Prompt(chosenW1);
      setWriting2Prompt(chosenW2);
      setSpeakingPrompt(chosenSp);

      await beginListeningStage(chosenListening, timing);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : "Failed to initialize exam"
      );
    } finally {
      setPreparingExam(false);
    }
  };

  const triggerListeningPlayback = useCallback(async () => {
    setListeningPhase("playing");
    setSecondsLeft(0);
    if (audioRef.current && audioUrlRef.current) {
      try {
        audioRef.current.playbackRate = 1.0;
        await audioRef.current.play();
        setListeningNeedsTap(false);
      } catch {
        setListeningNeedsTap(true);
      }
    }
  }, []);

  const submitListeningAndAdvance = useCallback(async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setStageBusy(true);
    setTransitionNotice("Time up — submitting Listening and moving to Reading...");
    if (audioRef.current) audioRef.current.pause();

    try {
      const res = await fetch("/api/listening/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseId: listeningEx.id,
          section: `${listeningEx.section} (Exam Mode)`,
          title: `[Exam] ${listeningEx.title}`,
          durationSeconds: Math.round(audioDuration),
          questions: listeningEx.questions.map((q) => ({
            id: q.id,
            prompt: q.prompt,
            acceptedAnswers: q.acceptedAnswers,
            explanation: q.explanation,
            userAnswer: listeningAnswersRef.current[q.id] ?? "",
          })),
        }),
      });
      const json = await res.json();
      if (res.ok && json.result) {
        setResults((prev) => ({
          ...prev,
          listening: {
            band: json.result.overallBand,
            summary: `${json.result.correctCount}/${json.result.totalCount} correct (${json.result.accuracyPct}%)`,
          },
        }));
      } else {
        setResults((prev) => ({
          ...prev,
          listening: { band: 0, summary: "Submitted (grading unavailable)" },
        }));
      }
    } catch {
      setResults((prev) => ({
        ...prev,
        listening: { band: 0, summary: "Submitted (network error)" },
      }));
    } finally {
      setStage("reading");
      setSecondsLeft(timing.readingSec);
      setStageBusy(false);
      setTransitionNotice(null);
      submittingRef.current = false;
    }
  }, [listeningEx, audioDuration, timing.readingSec]);

  const submitReadingAndAdvance = useCallback(async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setStageBusy(true);
    setTransitionNotice(
      "Time up — submitting Reading and moving to Writing Task 1..."
    );

    try {
      const res = await fetch("/api/reading/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passageId: readingPassage.id,
          title: `[Exam] ${readingPassage.title}`,
          durationSeconds: timing.readingSec,
          questions: readingPassage.questions.map((q) => ({
            id: q.id,
            prompt: q.prompt,
            acceptedAnswers: q.acceptedAnswers,
            explanation: q.explanation,
            userAnswer: readingAnswersRef.current[q.id] ?? "",
          })),
        }),
      });
      const json = await res.json();
      if (res.ok && json.result) {
        setResults((prev) => ({
          ...prev,
          reading: {
            band: json.result.overallBand,
            summary: `${json.result.correctCount}/${json.result.totalCount} correct (${json.result.accuracyPct}%)`,
          },
        }));
      } else {
        setResults((prev) => ({
          ...prev,
          reading: { band: 0, summary: "Submitted (grading unavailable)" },
        }));
      }
    } catch {
      setResults((prev) => ({
        ...prev,
        reading: { band: 0, summary: "Submitted (network error)" },
      }));
    } finally {
      setStage("writing1");
      setSecondsLeft(timing.writing1Sec);
      setStageBusy(false);
      setTransitionNotice(null);
      submittingRef.current = false;
    }
  }, [readingPassage, timing.readingSec, timing.writing1Sec]);

  const submitWriting1AndAdvance = useCallback(async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setStageBusy(true);
    setTransitionNotice(
      "Time up — evaluating Writing Task 1 and moving to Writing Task 2..."
    );

    const text = writing1EssayRef.current.trim();
    const words = countWords(text);

    try {
      if (text.length < 20) {
        setResults((prev) => ({
          ...prev,
          writing1: {
            band: 0,
            summary: `Incomplete (${words} words written before timer expired).`,
          },
        }));
      } else {
        const res = await fetch("/api/writing/evaluate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            taskType: "task1",
            title: `[Exam] ${writing1Prompt.title}`,
            prompt: writing1Prompt.prompt,
            chartSummary: formatTask1DataSummary(writing1Prompt.chartData),
            essay: text,
            durationSeconds: timing.writing1Sec,
          }),
        });
        const json = await res.json();
        if (res.ok && json.evaluation) {
          setResults((prev) => ({
            ...prev,
            writing1: {
              band: json.evaluation.overallBand,
              summary: json.evaluation.examinerSummary,
              detail: `${words} words (min 150)`,
            },
          }));
        } else {
          setResults((prev) => ({
            ...prev,
            writing1: {
              band: 0,
              summary: json.error || "Could not grade Task 1.",
            },
          }));
        }
      }
    } catch {
      setResults((prev) => ({
        ...prev,
        writing1: { band: 0, summary: "Network error grading Task 1." },
      }));
    } finally {
      setStage("writing2");
      setSecondsLeft(timing.writing2Sec);
      setStageBusy(false);
      setTransitionNotice(null);
      submittingRef.current = false;
    }
  }, [writing1Prompt, timing.writing1Sec, timing.writing2Sec]);

  const beginSpeakingPrep = useCallback(
    async (prompt: SpeakingPrompt, cfg: TimingConfig) => {
      setStage("speaking");
      setSpeakingPhase("prep");
      setSecondsLeft(cfg.speakingPrepSec);

      // Automatically play examiner British voice reading the cue card
      try {
        const res = await fetch("/api/listening/audio", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            turns: [
              {
                speaker: "Examiner",
                role: "lecturer",
                text: `Now let's begin the Speaking test. You have ${cfg.speakingPrepSec} seconds to prepare. ${prompt.questions.join(". ").replace(/•/g, "")}`,
              },
            ],
          }),
        });
        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          examinerAudioRef.current = audio;
          audio.onended = () => URL.revokeObjectURL(url);
          await audio.play().catch(() => {});
        }
      } catch {
        // Continue prep countdown even if examiner TTS fails
      }
    },
    []
  );

  const submitWriting2AndAdvance = useCallback(async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setStageBusy(true);
    setTransitionNotice(
      "Time up — evaluating Writing Task 2 and launching Speaking..."
    );

    const text = writing2EssayRef.current.trim();
    const words = countWords(text);

    try {
      if (text.length < 20) {
        setResults((prev) => ({
          ...prev,
          writing2: {
            band: 0,
            summary: `Incomplete (${words} words written before timer expired).`,
          },
        }));
      } else {
        const res = await fetch("/api/writing/evaluate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            taskType: "task2",
            title: `[Exam] ${writing2Prompt.title}`,
            prompt: writing2Prompt.prompt,
            essay: text,
            durationSeconds: timing.writing2Sec,
          }),
        });
        const json = await res.json();
        if (res.ok && json.evaluation) {
          setResults((prev) => ({
            ...prev,
            writing2: {
              band: json.evaluation.overallBand,
              summary: json.evaluation.examinerSummary,
              detail: `${words} words (min 250)`,
            },
          }));
        } else {
          setResults((prev) => ({
            ...prev,
            writing2: {
              band: 0,
              summary: json.error || "Could not grade Task 2.",
            },
          }));
        }
      }
    } catch {
      setResults((prev) => ({
        ...prev,
        writing2: { band: 0, summary: "Network error grading Task 2." },
      }));
    } finally {
      setStageBusy(false);
      setTransitionNotice(null);
      submittingRef.current = false;
      await beginSpeakingPrep(speakingPrompt, timing);
    }
  }, [writing2Prompt, timing, speakingPrompt, beginSpeakingPrep]);

  const submitSpeakingAndFinish = useCallback(async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setStageBusy(true);
    setTransitionNotice(
      "Time up — transcribing Speaking and generating Official Test Report..."
    );

    const stopRecorderAndGetBlob = async (): Promise<Blob | null> => {
      const rec = mediaRecorderRef.current;
      if (!rec) return null;
      if (rec.state === "recording") {
        await new Promise<void>((resolve) => {
          const prevOnStop = rec.onstop;
          rec.onstop = (ev) => {
            if (typeof prevOnStop === "function") prevOnStop.call(rec, ev);
            resolve();
          };
          rec.stop();
        });
      }
      if (audioChunksRef.current.length === 0) return null;
      return new Blob(audioChunksRef.current, {
        type: rec.mimeType || "audio/webm",
      });
    };

    try {
      const blob = await stopRecorderAndGetBlob();
      const manualText = speakingManualRef.current.trim();

      if (!blob && manualText.length < 15) {
        setResults((prev) => ({
          ...prev,
          speaking: {
            band: 0,
            summary:
              "No spoken recording or transcript captured before timer expired.",
          },
        }));
      } else {
        const formData = new FormData();
        formData.append("part", speakingPrompt.part);
        formData.append("title", `[Exam] ${speakingPrompt.title}`);
        formData.append("prompt", speakingPrompt.questions.join("\n"));
        formData.append("durationSeconds", String(recordingSecondsRef.current));
        if (blob && blob.size > 0) {
          const ext = blob.type.includes("mp4") ? "m4a" : "webm";
          formData.append(
            "audio",
            new File([blob], `exam-speaking.${ext}`, { type: blob.type })
          );
        } else {
          formData.append("transcript", manualText);
        }

        const res = await fetch("/api/speaking/evaluate", {
          method: "POST",
          body: formData,
        });
        const json = await res.json();
        if (res.ok && json.evaluation) {
          setResults((prev) => ({
            ...prev,
            speaking: {
              band: json.evaluation.overallBand,
              summary: json.evaluation.examinerSummary,
              detail: `${json.evaluation.wordCount} words${json.evaluation.wpm ? ` · ${json.evaluation.wpm} WPM` : ""}`,
            },
          }));
        } else {
          setResults((prev) => ({
            ...prev,
            speaking: {
              band: 0,
              summary: json.error || "Could not grade Speaking response.",
            },
          }));
        }
      }
    } catch {
      setResults((prev) => ({
        ...prev,
        speaking: { band: 0, summary: "Network error grading Speaking." },
      }));
    } finally {
      setStage("results");
      setStageBusy(false);
      setTransitionNotice(null);
      submittingRef.current = false;
    }
  }, [speakingPrompt]);

  // Master proctored countdown timer — automatically pushes user forward!
  useEffect(() => {
    if (
      stage === "lobby" ||
      stage === "results" ||
      stageBusy ||
      (stage === "listening" && listeningPhase === "playing")
    ) {
      return;
    }

    if (secondsLeft <= 0) {
      const timeoutId = setTimeout(() => {
        if (stage === "listening" && listeningPhase === "preview") {
          if (listeningAudioReady) {
            void triggerListeningPlayback();
          }
        } else if (stage === "listening" && listeningPhase === "review") {
          void submitListeningAndAdvance();
        } else if (stage === "reading") {
          void submitReadingAndAdvance();
        } else if (stage === "writing1") {
          void submitWriting1AndAdvance();
        } else if (stage === "writing2") {
          void submitWriting2AndAdvance();
        } else if (stage === "speaking" && speakingPhase === "prep") {
          void startSpeakingRecording();
        } else if (stage === "speaking" && speakingPhase === "recording") {
          void submitSpeakingAndFinish();
        }
      }, 0);
      return () => clearTimeout(timeoutId);
    }

    const id = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
      if (stage === "speaking" && speakingPhase === "recording") {
        setRecordingSeconds((prev) => prev + 1);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [
    stage,
    stageBusy,
    secondsLeft,
    listeningPhase,
    listeningAudioReady,
    speakingPhase,
    triggerListeningPlayback,
    submitListeningAndAdvance,
    submitReadingAndAdvance,
    submitWriting1AndAdvance,
    submitWriting2AndAdvance,
    startSpeakingRecording,
    submitSpeakingAndFinish,
  ]);

  const finalOutcome = useMemo(() => {
    if (stage !== "results") return null;
    const listeningBand = results.listening?.band ?? 0;
    const readingBand = results.reading?.band ?? 0;
    const writingBand = calculateWritingCombinedBand(
      results.writing1?.band ?? 0,
      results.writing2?.band ?? 0
    );
    const speakingBand = results.speaking?.band ?? 0;

    return {
      listeningBand,
      readingBand,
      writingBand,
      speakingBand,
      ...evaluateExamOutcome({
        listening: listeningBand,
        reading: readingBand,
        writing: writingBand,
        speaking: speakingBand,
      }),
    };
  }, [stage, results]);

  const stagesMeta: Array<{ id: ExamStage; label: string }> = [
    { id: "listening", label: "1. Listening" },
    { id: "reading", label: "2. Reading" },
    { id: "writing1", label: "3. Writing T1" },
    { id: "writing2", label: "4. Writing T2" },
    { id: "speaking", label: "5. Speaking" },
  ];

  const activeIndex = stagesMeta.findIndex((s) => s.id === stage);

  return (
    <div className="space-y-6">
      {/* Hidden Listening <audio> element */}
      <audio
        ref={audioRef}
        preload="auto"
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            setAudioDuration(e.currentTarget.duration);
          }
        }}
        onTimeUpdate={(e) => setAudioCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => {
          setListeningPhase("review");
          setSecondsLeft(timing.listeningReviewSec);
        }}
      />

      {/* LOBBY */}
      {stage === "lobby" && (
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="rounded-2xl border border-rose-200 bg-gradient-to-br from-slate-900 via-rose-950 to-slate-900 p-7 text-white shadow-sm">
            <div className="inline-flex items-center gap-2 rounded-full bg-rose-500/20 border border-rose-400/30 px-3 py-1 text-xs font-bold text-rose-200">
              <ShieldAlert className="h-3.5 w-3.5" />
              Official Proctored Simulation · IELTS Academic
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Full IELTS Academic Exam Mode
            </h1>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              Experience real test-day pressure from start to finish:{" "}
              <strong className="text-white">
                Listening → Academic Reading → Writing Task 1 → Writing Task 2 → Speaking
              </strong>
              . Timers start automatically, pausing and replaying are locked, and when time expires your work is submitted immediately and the test pushes you straight to the next section—even if you haven&apos;t finished.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                1. Choose Exam Timing
              </h2>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                {(["official", "express"] as const).map((key) => {
                  const cfg = TIMING_PRESETS[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPreset(key)}
                      className={`rounded-xl border p-4 text-left transition ${
                        preset === key
                          ? "border-rose-600 bg-rose-50/70 ring-2 ring-rose-100"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="font-bold text-sm text-slate-900">
                        {cfg.label}
                      </div>
                      <div className="mt-1 text-xs text-slate-600">
                        {cfg.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h2 className="text-sm font-bold text-slate-900">
                2. Exam Paper Source
              </h2>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setUseAiFresh(false)}
                  className={`rounded-xl border p-4 text-left transition ${
                    !useAiFresh
                      ? "border-rose-600 bg-rose-50/70 ring-2 ring-rose-100"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="font-bold text-sm text-slate-900">
                    Curated Exam Paper (Instant Start)
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    Starts immediately with verified built-in Academic passages, charts, and audio script.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setUseAiFresh(true)}
                  className={`rounded-xl border p-4 text-left transition ${
                    useAiFresh
                      ? "border-rose-600 bg-rose-50/70 ring-2 ring-rose-100"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-sm text-slate-900">
                    <Sparkles className="h-4 w-4 text-rose-600" />
                    Fresh Unseen AI Paper (~8s prep)
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    Generates brand-new unseen Listening, Reading, Writing, and Speaking tasks via Groq.
                  </div>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <div className="text-xs font-bold text-slate-800">
                  3. Microphone Check (for automatic Stage 5 Speaking)
                </div>
                <div className="text-xs text-slate-500">
                  {micStatus === "granted"
                    ? "Microphone ready — Speaking will auto-record after prep time ends."
                    : micStatus === "denied"
                      ? "Microphone unavailable — a fallback text box will appear during Speaking."
                      : "Grant microphone permission now so no browser popup interrupts Stage 5."}
                </div>
              </div>
              <button
                type="button"
                onClick={checkMicrophone}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Mic className="h-3.5 w-3.5 text-rose-600" />
                {micStatus === "granted" ? "Mic Verified ✓" : "Test Microphone"}
              </button>
            </div>

            {globalError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                {globalError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <Link
                href="/"
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                ← Back to Dashboard (Practice Mode)
              </Link>
              <button
                onClick={startExam}
                disabled={preparingExam}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
              >
                {preparingExam ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Preparing Official Exam Paper...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    Begin Official Exam
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PROCTORED EXAM HEADER BAR (Stages 1..5) */}
      {stage !== "lobby" && stage !== "results" && (
        <div className="sticky top-16 z-20 rounded-xl border border-rose-300 bg-slate-900 px-4 py-3 text-white shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {stagesMeta.map((s, idx) => (
                <span
                  key={s.id}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                    idx === activeIndex
                      ? "bg-rose-600 text-white"
                      : idx < activeIndex
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-white/10 text-slate-400"
                  }`}
                >
                  {s.label}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-3">
              {stage === "listening" && listeningPhase === "playing" ? (
                <div className="flex items-center gap-2 rounded-lg bg-rose-600/30 border border-rose-400/40 px-3 py-1.5 font-mono text-sm font-bold text-rose-100">
                  <Volume2 className="h-4 w-4 animate-pulse" />
                  AUDIO LIVE · {formatClock(audioCurrentTime)} /{" "}
                  {formatClock(audioDuration)}
                </div>
              ) : (
                <div
                  className={`flex items-center gap-2 rounded-lg px-3 py-1.5 font-mono text-base font-extrabold tabular-nums ${
                    secondsLeft <= 60
                      ? "bg-rose-600 text-white animate-pulse"
                      : "bg-white/10 text-white"
                  }`}
                >
                  <Clock className="h-4 w-4" />
                  {formatClock(secondsLeft)}
                </div>
              )}

              <button
                disabled={stageBusy}
                onClick={() => {
                  if (stage === "listening") void submitListeningAndAdvance();
                  else if (stage === "reading") void submitReadingAndAdvance();
                  else if (stage === "writing1") void submitWriting1AndAdvance();
                  else if (stage === "writing2") void submitWriting2AndAdvance();
                  else if (stage === "speaking") {
                    if (speakingPhase === "prep") {
                      void startSpeakingRecording();
                    } else {
                      void submitSpeakingAndFinish();
                    }
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25 disabled:opacity-50"
              >
                {stageBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowRight className="h-3.5 w-3.5" />
                )}
                {stage === "speaking" && speakingPhase === "prep"
                  ? "Start Speaking Now"
                  : stage === "speaking"
                    ? "Finish Exam"
                    : "Submit Early →"}
              </button>
            </div>
          </div>

          {transitionNotice && (
            <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-indigo-600/40 px-3 py-2 text-xs font-semibold text-indigo-100">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {transitionNotice}
            </div>
          )}
        </div>
      )}

      {/* STAGE 1: LISTENING */}
      {stage === "listening" && (
        <div className="space-y-5">
          <div className="rounded-xl border border-violet-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Headphones className="h-5 w-5 text-violet-600" />
                <h2 className="text-lg font-bold text-slate-900">
                  Section 1 · {listeningEx.title}
                </h2>
              </div>
              <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700">
                {listeningPhase === "preview"
                  ? `Previewing Questions (${secondsLeft}s before audio starts)`
                  : listeningPhase === "playing"
                    ? "Playing Once — No Pause / No Replay"
                    : `Final Answer Check (${secondsLeft}s before auto-advance)`}
              </span>
            </div>
            <p className="text-xs text-slate-600">{listeningEx.context}</p>

            {listeningNeedsTap && (
              <button
                onClick={() => void triggerListeningPlayback()}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white"
              >
                <Play className="h-4 w-4 fill-current" />
                Click to Start Exam Audio Now
              </button>
            )}

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full bg-violet-600 transition-all"
                style={{
                  width:
                    listeningPhase === "playing" && audioDuration > 0
                      ? `${Math.min(100, (audioCurrentTime / audioDuration) * 100)}%`
                      : listeningPhase === "review"
                        ? "100%"
                        : "0%",
                }}
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {listeningEx.questions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 bg-white p-4 text-sm"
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
                    value={listeningAnswers[q.id] ?? ""}
                    onChange={(e) =>
                      setListeningAnswers((prev) => ({
                        ...prev,
                        [q.id]: e.target.value,
                      }))
                    }
                    placeholder="Write your answer..."
                    className="mt-2.5 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
                  />
                ) : (
                  <div className="mt-2.5 space-y-1.5">
                    {(q.options ?? []).map((opt) => (
                      <label
                        key={opt}
                        className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs hover:bg-slate-50"
                      >
                        <input
                          type="radio"
                          name={`exam-ls-${q.id}`}
                          checked={listeningAnswers[q.id] === opt}
                          onChange={() =>
                            setListeningAnswers((prev) => ({
                              ...prev,
                              [q.id]: opt,
                            }))
                          }
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STAGE 2: ACADEMIC READING */}
      {stage === "reading" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <article className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:max-h-[72vh] lg:overflow-y-auto">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-sky-700">
              <BookOpen className="h-4 w-4" />
              Academic Reading · {readingPassage.topic}
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              {readingPassage.title}
            </h2>
            <div className="space-y-4">
              {readingPassage.paragraphs.map((p) => (
                <div key={p.label} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-bold text-slate-700">
                    {p.label}
                  </span>
                  <p className="text-sm leading-relaxed text-slate-800">
                    {p.text}
                  </p>
                </div>
              ))}
            </div>
          </article>

          <div className="lg:col-span-5 space-y-3 rounded-xl border border-slate-200 bg-white p-5 lg:max-h-[72vh] lg:overflow-y-auto">
            {readingPassage.questions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-lg border border-slate-200 p-3.5 text-sm"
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
                    value={readingAnswers[q.id] ?? ""}
                    onChange={(e) =>
                      setReadingAnswers((prev) => ({
                        ...prev,
                        [q.id]: e.target.value,
                      }))
                    }
                    placeholder="Exact answer from passage..."
                    className="mt-2 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
                  />
                ) : (
                  <div className="mt-2 space-y-1.5">
                    {(q.options ?? []).map((opt) => (
                      <label
                        key={opt}
                        className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs hover:bg-slate-50"
                      >
                        <input
                          type="radio"
                          name={`exam-rd-${q.id}`}
                          checked={readingAnswers[q.id] === opt}
                          onChange={() =>
                            setReadingAnswers((prev) => ({
                              ...prev,
                              [q.id]: opt,
                            }))
                          }
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STAGE 3: WRITING TASK 1 */}
      {stage === "writing1" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-indigo-700">
              <PenTool className="h-4 w-4" />
              Academic Writing Task 1 (1/3 Weight · Min 150 Words)
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              {writing1Prompt.title}
            </h2>
            <p className="text-sm leading-relaxed text-slate-700">
              {writing1Prompt.prompt}
            </p>
            {writing1Prompt.chartData && (
              <Task1Visual data={writing1Prompt.chartData} />
            )}
          </div>

          <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">
                Exam Editor (auto-submits at 00:00)
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-bold ${
                  countWords(writing1Essay) >= 150
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                {countWords(writing1Essay)} / 150 words
              </span>
            </div>
            <textarea
              value={writing1Essay}
              onChange={(e) => setWriting1Essay(e.target.value)}
              rows={16}
              disabled={stageBusy}
              placeholder="Write your Academic Task 1 summary here..."
              className="flex-1 rounded-lg border border-slate-200 p-3.5 text-sm leading-relaxed focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* STAGE 4: WRITING TASK 2 */}
      {stage === "writing2" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-indigo-700">
              <PenTool className="h-4 w-4" />
              Academic Writing Task 2 (2/3 Weight · Min 250 Words)
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              {writing2Prompt.title}
            </h2>
            <p className="text-sm leading-relaxed text-slate-700">
              {writing2Prompt.prompt}
            </p>
          </div>

          <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">
                Exam Editor (auto-submits at 00:00)
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-bold ${
                  countWords(writing2Essay) >= 250
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                {countWords(writing2Essay)} / 250 words
              </span>
            </div>
            <textarea
              value={writing2Essay}
              onChange={(e) => setWriting2Essay(e.target.value)}
              rows={16}
              disabled={stageBusy}
              placeholder="Write your Academic Task 2 essay here..."
              className="flex-1 rounded-lg border border-slate-200 p-3.5 text-sm leading-relaxed focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* STAGE 5: SPEAKING */}
      {stage === "speaking" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                Speaking Part 2 Cue Card
              </span>
              <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700">
                {speakingPhase === "prep"
                  ? `Prep Time (${secondsLeft}s)`
                  : `LIVE RECORDING (${secondsLeft}s left)`}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              {speakingPrompt.title}
            </h2>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              {speakingPrompt.questions.map((q, i) => (
                <p
                  key={i}
                  className={
                    i === 0
                      ? "text-sm font-bold text-slate-900"
                      : "text-sm text-slate-700"
                  }
                >
                  {q}
                </p>
              ))}
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">
                Cue Card Prep Notes
              </label>
              <textarea
                value={speakingNotes}
                onChange={(e) => setSpeakingNotes(e.target.value)}
                rows={4}
                placeholder="Write brief bullet-point keywords during preparation..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-xs"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-4">
            {speakingPhase === "prep" ? (
              <div className="my-auto text-center space-y-3 py-8">
                <Clock className="mx-auto h-10 w-10 text-amber-500" />
                <h3 className="text-lg font-bold text-slate-900">
                  Preparation Time Active
                </h3>
                <p className="text-xs text-slate-600 max-w-sm mx-auto">
                  Microphone recording will begin <strong>automatically</strong>{" "}
                  when the countdown reaches 00:00.
                </p>
                <div className="font-mono text-4xl font-extrabold text-slate-900">
                  {formatClock(secondsLeft)}
                </div>
              </div>
            ) : (
              <div className="my-auto text-center space-y-4 py-6">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 text-rose-600 animate-pulse">
                  <Mic className="h-8 w-8" />
                </div>
                <h3 className="text-lg font-bold text-rose-700">
                  Recording Your Answer...
                </h3>
                <p className="text-xs text-slate-600">
                  Speak clearly and continuously. Recording stops and submits automatically at 00:00.
                </p>
                <div className="font-mono text-3xl font-extrabold text-slate-900">
                  {formatClock(recordingSeconds)} elapsed
                </div>
                <button
                  onClick={() => void submitSpeakingAndFinish()}
                  disabled={stageBusy}
                  className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop &amp; Submit Exam Now
                </button>

                {micStatus === "denied" && (
                  <div className="pt-3 text-left">
                    <label className="text-xs font-semibold text-amber-800">
                      Microphone blocked — type your spoken answer before 00:00:
                    </label>
                    <textarea
                      value={speakingManualTranscript}
                      onChange={(e) =>
                        setSpeakingManualTranscript(e.target.value)
                      }
                      rows={4}
                      className="mt-1 w-full rounded-lg border border-amber-300 p-2.5 text-xs"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* STAGE 6: OFFICIAL TEST REPORT FORM (TRF) */}
      {stage === "results" && finalOutcome && (
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 text-white">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  Official IELTS Academic Simulation · Test Report Form
                </div>
                <h1 className="mt-1 text-2xl font-bold">
                  {finalOutcome.passedGoal
                    ? "Target Achieved! Ready for Dec 12"
                    : finalOutcome.anyBelowFloor
                      ? "Floor Warning: Sub-Test Below 5.5"
                      : "Safe Floor Met — Keep Pushing Toward 6.5"}
                </h1>
                <p className="mt-1 text-xs text-slate-300">
                  All section results have been saved automatically to your Dashboard and History.
                </p>
              </div>
              <div className="rounded-2xl border border-white/20 bg-white/10 px-6 py-4 text-center">
                <div className="text-[11px] uppercase tracking-wider text-indigo-200">
                  Overall Band
                </div>
                <div className="text-4xl font-extrabold tabular-nums">
                  {finalOutcome.overallBand.toFixed(1)}
                </div>
                <div className="text-[11px] text-slate-300">
                  Target {TARGET_OVERALL_BAND.toFixed(1)} · Min{" "}
                  {MIN_SUBTEST_BAND.toFixed(1)}
                </div>
              </div>
            </div>

            {finalOutcome.anyBelowFloor ? (
              <div className="mt-4 flex items-center gap-2 rounded-lg bg-rose-500/20 border border-rose-400/40 px-4 py-2.5 text-xs text-rose-100">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
                <span>
                  Below {MIN_SUBTEST_BAND.toFixed(1)} minimum floor in:{" "}
                  <strong>{finalOutcome.belowFloorModules.join(", ")}</strong>.
                  Drill these in Practice Mode before your next exam simulation!
                </span>
              </div>
            ) : finalOutcome.passedGoal ? (
              <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-4 py-2.5 text-xs text-emerald-100">
                <Trophy className="h-4 w-4 shrink-0 text-emerald-300" />
                <span>
                  Passed every requirement: Overall ≥{" "}
                  {TARGET_OVERALL_BAND.toFixed(1)} and zero sub-tests below{" "}
                  {MIN_SUBTEST_BAND.toFixed(1)}!
                </span>
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-2 rounded-lg bg-amber-500/20 border border-amber-400/40 px-4 py-2.5 text-xs text-amber-100">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-300" />
                <span>
                  Every sub-test cleared your {MIN_SUBTEST_BAND.toFixed(1)}{" "}
                  floor. Raise your weakest score by +0.5 to cross{" "}
                  {TARGET_OVERALL_BAND.toFixed(1)} overall.
                </span>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              {
                name: "Listening",
                band: finalOutcome.listeningBand,
                summary: results.listening?.summary,
              },
              {
                name: "Academic Reading",
                band: finalOutcome.readingBand,
                summary: results.reading?.summary,
              },
              {
                name: "Academic Writing (1/3 T1 + 2/3 T2)",
                band: finalOutcome.writingBand,
                summary: `Task 1: Band ${(results.writing1?.band ?? 0).toFixed(1)} (${results.writing1?.detail ?? "—"}) · Task 2: Band ${(results.writing2?.band ?? 0).toFixed(1)} (${results.writing2?.detail ?? "—"})`,
              },
              {
                name: "Speaking",
                band: finalOutcome.speakingBand,
                summary: results.speaking?.summary,
              },
            ].map((item) => (
              <div
                key={item.name}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900">{item.name}</h3>
                  <BandBadge band={item.band} />
                </div>
                <StatusPill band={item.band} />
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.summary}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/history"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Inspect Full Examiner Reports in History →
            </Link>
            <button
              onClick={() => setStage("lobby")}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
            >
              Take Another Exam Simulation
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
