"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  GraduationCap,
  Headphones,
  History,
  LayoutDashboard,
  Library,
  LogOut,
  Map,
  Mic,
  PenTool,
  ShieldAlert,
} from "lucide-react";
import {
  daysUntilExam,
  MIN_SUBTEST_BAND,
  TARGET_OVERALL_BAND,
} from "@/lib/ielts-scoring";
import { useTrainingMode } from "@/components/TrainingModeContext";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/roadmap", label: "Roadmap", icon: Map },
  { href: "/exam", label: "Exam Sim", icon: ShieldAlert },
  { href: "/writing", label: "Writing", icon: PenTool },
  { href: "/speaking", label: "Speaking", icon: Mic },
  { href: "/reading", label: "Reading", icon: BookOpen },
  { href: "/listening", label: "Listening", icon: Headphones },
  { href: "/vocab", label: "Vocab", icon: Library },
  { href: "/history", label: "History", icon: History },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const daysLeft = daysUntilExam();
  const { mode, isExamMode, setMode } = useTrainingMode();

  if (pathname === "/login") {
    return null;
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-lg text-white shadow-sm ${
              isExamMode ? "bg-rose-600" : "bg-indigo-600"
            }`}
          >
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="hidden sm:block">
            <div className="text-sm font-bold tracking-tight text-slate-900">
              IELTS Academic
            </div>
            <div className="text-[11px] font-medium text-slate-500">
              {TARGET_OVERALL_BAND.toFixed(1)} target ·{" "}
              {MIN_SUBTEST_BAND.toFixed(1)} min · {daysLeft}d
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-0.5 lg:flex">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            const isExamLink = item.href === "/exam";
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? isExamLink
                      ? "bg-rose-50 text-rose-700 font-semibold"
                      : "bg-indigo-50 text-indigo-700 font-semibold"
                    : isExamLink
                      ? "text-rose-700 hover:bg-rose-50"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {/* Global Practice / Exam Mode Switcher */}
          <div
            role="group"
            aria-label="Training mode"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold"
          >
            <button
              type="button"
              onClick={() => setMode("practice")}
              className={`rounded-md px-2.5 py-1 transition ${
                mode === "practice"
                  ? "bg-white text-indigo-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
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
                  : "text-slate-600 hover:text-rose-700"
              }`}
            >
              Exam
            </button>
          </div>

          <button
            onClick={handleLogout}
            title="Sign out"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Sign out</span>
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
                Exam Mode Active — Timers auto-start, hints hidden, and unfinished tasks auto-submit at 00:00.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/exam"
                className="rounded bg-white px-2.5 py-0.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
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

      {/* Mobile / Tablet navigation strip */}
      <nav className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-3 py-2 lg:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                active
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
