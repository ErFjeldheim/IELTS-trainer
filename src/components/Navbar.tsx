"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Calendar,
  GraduationCap,
  Headphones,
  History,
  LayoutDashboard,
  Library,
  LogOut,
  Map,
  Menu,
  Mic,
  PenTool,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  daysUntilExam,
  MIN_SUBTEST_BAND,
  TARGET_OVERALL_BAND,
} from "@/lib/ielts-scoring";
import { useTrainingMode } from "@/components/TrainingModeContext";
import { ThemeToggle } from "@/components/ThemeToggle";

const NAV_GROUPS = [
  {
    heading: "Training Flow",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      { href: "/roadmap", label: "10-Day Roadmap", icon: Map },
      { href: "/exam", label: "Full Exam Simulator", icon: ShieldAlert, exam: true },
    ],
  },
  {
    heading: "IELTS Academic Modules",
    items: [
      { href: "/writing", label: "Academic Writing", icon: PenTool },
      { href: "/speaking", label: "Speaking Studio", icon: Mic },
      { href: "/reading", label: "Academic Reading", icon: BookOpen },
      { href: "/listening", label: "Listening Simulator", icon: Headphones },
    ],
  },
  {
    heading: "Study & Review",
    items: [
      { href: "/vocab", label: "Academic Vocab Bank", icon: Library },
      { href: "/history", label: "Practice History", icon: History },
    ],
  },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const daysLeft = daysUntilExam();
  const { mode, isExamMode, setMode } = useTrainingMode();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  if (pathname === "/login") {
    return null;
  }

  async function handleLogout() {
    setMenuOpen(false);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          {/* Brand Logo — always full width, never squeezed */}
          <Link
            href="/"
            onClick={() => setMenuOpen(false)}
            className="flex items-center gap-3 shrink-0"
          >
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white shadow-sm ${
                isExamMode ? "bg-rose-600" : "bg-indigo-600"
              }`}
            >
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="whitespace-nowrap">
              <div className="text-sm font-bold tracking-tight text-slate-900">
                IELTS Academic Trainer
              </div>
              <div className="text-[11px] font-medium text-slate-500">
                Target {TARGET_OVERALL_BAND.toFixed(1)} · Min{" "}
                {MIN_SUBTEST_BAND.toFixed(1)} · {daysLeft}d left
              </div>
            </div>
          </Link>

          {/* Right controls: Practice/Exam toggle + Theme switch + Burger Menu button */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Training mode"
              className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                onClick={() => setMode("practice")}
                className={`rounded-md px-2.5 py-1 transition ${
                  mode === "practice"
                    ? "bg-white text-indigo-700 shadow-xs dark:bg-slate-700 dark:text-indigo-200"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                Practice
              </button>
              <button
                type="button"
                onClick={() => setMode("exam")}
                className={`rounded-md px-2.5 py-1 transition ${
                  mode === "exam"
                    ? "bg-rose-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-rose-700 dark:text-slate-400 dark:hover:text-rose-300"
                }`}
              >
                Exam
              </button>
            </div>

            <ThemeToggle variant="icon" />

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              {menuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">Menu</span>
            </button>
          </div>
        </div>

        {/* Exam Mode active strip across module pages */}
        {isExamMode && pathname !== "/exam" && (
          <div className="border-t border-rose-200 bg-rose-600 px-4 py-1.5 text-white">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Exam Mode Active — Timers auto-start, hints &amp; spellcheck disabled, auto-submits at 00:00.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/exam"
                  onClick={() => setMenuOpen(false)}
                  className="rounded bg-white px-2.5 py-0.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50 dark:bg-white dark:text-rose-700 dark:hover:bg-rose-50"
                >
                  Launch Full 4-Part Exam →
                </Link>
                <button
                  type="button"
                  onClick={() => setMode("practice")}
                  className="rounded border border-white/40 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-white/10"
                >
                  Switch to Practice
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Slide-over Burger Menu Drawer (Mobile & Desktop) */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          onClick={() => setMenuOpen(false)}
        >
          <aside
            role="dialog"
            aria-label="Navigation menu"
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-80 max-w-[85vw] flex-col justify-between bg-white shadow-2xl border-l border-slate-200 overflow-y-auto"
          >
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white ${
                      isExamMode ? "bg-rose-600" : "bg-indigo-600"
                    }`}
                  >
                    <GraduationCap className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-bold text-slate-900">
                    Navigation
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="p-4 space-y-5">
                {NAV_GROUPS.map((group) => (
                  <div key={group.heading} className="space-y-1">
                    <div className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {group.heading}
                    </div>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active =
                        item.href === "/"
                          ? pathname === "/"
                          : pathname.startsWith(item.href);
                      const isExamItem = "exam" in item && item.exam;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMenuOpen(false)}
                          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                            active
                              ? isExamItem
                                ? "bg-rose-50 text-rose-700 font-semibold"
                                : "bg-indigo-50 text-indigo-700 font-semibold"
                              : isExamItem
                                ? "text-rose-700 hover:bg-rose-50"
                                : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </nav>
            </div>

            <div className="border-t border-slate-100 p-4 space-y-3 bg-slate-50/70">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  Appearance
                </span>
                <ThemeToggle variant="segmented" />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-indigo-100 bg-indigo-50/70 px-3 py-2 text-xs font-semibold text-indigo-800">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  Exam: Dec 12, 2026
                </span>
                <span>{daysLeft}d left</span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
