"use client";

import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type TrainingMode = "practice" | "exam";

const STORAGE_KEY = "ielts_training_mode";
const CHANGE_EVENT = "ielts-training-mode-change";

interface TrainingModeContextValue {
  mode: TrainingMode;
  isExamMode: boolean;
  isPracticeMode: boolean;
  setMode: (mode: TrainingMode) => void;
}

const TrainingModeContext = createContext<TrainingModeContextValue>({
  mode: "practice",
  isExamMode: false,
  isPracticeMode: true,
  setMode: () => {},
});

function readStoredMode(): TrainingMode {
  if (typeof window === "undefined") return "practice";
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === "exam" ? "exam" : "practice";
}

function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(CHANGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(CHANGE_EVENT, handler);
  };
}

export function TrainingModeProvider({ children }: { children: ReactNode }) {
  const mode = useSyncExternalStore<TrainingMode>(
    subscribe,
    readStoredMode,
    () => "practice"
  );

  const setMode = useCallback((next: TrainingMode) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, next);
      window.dispatchEvent(new Event(CHANGE_EVENT));
    }
  }, []);

  return (
    <TrainingModeContext.Provider
      value={{
        mode,
        isExamMode: mode === "exam",
        isPracticeMode: mode === "practice",
        setMode,
      }}
    >
      {children}
    </TrainingModeContext.Provider>
  );
}

export function useTrainingMode() {
  return useContext(TrainingModeContext);
}
