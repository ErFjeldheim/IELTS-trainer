"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeContext";

const emptySubscribe = () => () => {};

/**
 * Compact Light / Dark mode toggle button or segmented switch.
 * Uses useSyncExternalStore hydration guard so SSR HTML matches client render cleanly.
 */
export function ThemeToggle({
  variant = "icon",
}: {
  variant?: "icon" | "segmented";
}) {
  const { theme, isDark, setTheme, toggleTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const effectiveDark = mounted ? isDark : false;
  const effectiveTheme = mounted ? theme : "light";

  if (variant === "segmented") {
    return (
      <div
        role="group"
        aria-label="Color theme"
        className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
      >
        <button
          type="button"
          onClick={() => setTheme("light")}
          aria-pressed={effectiveTheme === "light"}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
            effectiveTheme === "light"
              ? "bg-white text-amber-600 shadow-xs dark:bg-slate-700 dark:text-amber-300"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          }`}
        >
          <Sun className="h-3.5 w-3.5" />
          Light
        </button>
        <button
          type="button"
          onClick={() => setTheme("dark")}
          aria-pressed={effectiveTheme === "dark"}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
            effectiveTheme === "dark"
              ? "bg-slate-900 text-indigo-300 shadow-xs dark:bg-indigo-600 dark:text-white"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          }`}
        >
          <Moon className="h-3.5 w-3.5" />
          Dark
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={effectiveDark ? "Switch to light mode" : "Switch to dark mode"}
      title={effectiveDark ? "Switch to light mode" : "Switch to dark mode"}
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-xs transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700 dark:hover:text-amber-200"
    >
      {effectiveDark ? (
        <Sun className="h-4 w-4" />
      ) : (
        <Moon className="h-4 w-4" />
      )}
    </button>
  );
}
