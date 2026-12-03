"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { BandBadge, StatusPill } from "@/components/BandBadge";
import { RoadmapStepBanner } from "@/components/RoadmapStepBanner";

interface SessionItem {
  id: number;
  module: string;
  subType: string;
  title: string;
  prompt: string;
  userInput: string;
  wordCount: number;
  durationSeconds: number;
  overallBand: number;
  criteriaScores: Record<string, number>;
  feedback: Record<string, unknown>;
  createdAt: string;
}

function HistoryContent() {
  const searchParams = useSearchParams();
  const roadmapStepId = searchParams.get("roadmapStep");
  const requestedModule = searchParams.get("module");
  const validFilters = ["all", "writing", "speaking", "reading", "listening"];
  const initialFilter =
    requestedModule && validFilters.includes(requestedModule)
      ? requestedModule
      : "all";

  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [filter, setFilter] = useState<string>(initialFilter);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const url =
      filter === "all" ? "/api/sessions" : `/api/sessions?module=${filter}`;
    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json) setSessions(json.sessions ?? []);
      })
      .catch(() => {
        // ignore network errors
      });
    return () => {
      active = false;
    };
  }, [filter]);

  async function handleDelete(id: number) {
    const res = await fetch(`/api/sessions/${id}`, { method: "DELETE" });
    if (res.ok) {
      setSessions((prev) => prev.filter((s) => s.id !== id));
    }
  }

  return (
    <div className="space-y-6">
      <RoadmapStepBanner stepId={roadmapStepId} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Practice History &amp; Reports
          </h1>
          <p className="text-sm text-slate-600">
            Review past essays, speaking transcripts, criterion scores, and exam progress.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {["all", "writing", "speaking", "reading", "listening"].map((m) => (
            <button
              key={m}
              onClick={() => setFilter(m)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize ${
                filter === m
                  ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {sessions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No practice sessions found for this filter yet.
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => {
            const open = expandedId === s.id;
            const summary =
              typeof s.feedback?.examinerSummary === "string"
                ? s.feedback.examinerSummary
                : null;
            return (
              <div
                key={s.id}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <button
                    onClick={() => setExpandedId(open ? null : s.id)}
                    className="flex flex-1 items-center gap-3 text-left"
                  >
                    {open ? (
                      <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                          {s.module}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {s.title}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {s.subType} · {new Date(s.createdAt).toLocaleString()}
                        {s.durationSeconds > 0
                          ? ` · ${Math.round(s.durationSeconds / 60)}m ${s.durationSeconds % 60}s`
                          : ""}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2">
                    <StatusPill band={s.overallBand} />
                    <BandBadge band={s.overallBand} size="sm" />
                    <button
                      onClick={() => handleDelete(s.id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete session"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {open && (
                  <div className="border-t border-slate-100 bg-slate-50/70 p-4 space-y-4 text-xs">
                    {summary && (
                      <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 p-3 text-slate-800">
                        <strong className="text-indigo-900">
                          Examiner Summary:
                        </strong>{" "}
                        {summary}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {Object.entries(s.criteriaScores ?? {}).map(([k, v]) => (
                        <span
                          key={k}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700"
                        >
                          {k}: <strong>{Number(v).toFixed(1)}</strong>
                        </span>
                      ))}
                    </div>

                    <div>
                      <div className="font-bold text-slate-700 mb-1">
                        Prompt
                      </div>
                      <p className="whitespace-pre-line rounded-lg border border-slate-200 bg-white p-3 text-slate-700">
                        {s.prompt}
                      </p>
                    </div>

                    <div>
                      <div className="font-bold text-slate-700 mb-1">
                        Your Submission / Result
                      </div>
                      <p className="whitespace-pre-line rounded-lg border border-slate-200 bg-white p-3 text-slate-800 leading-relaxed">
                        {s.userInput}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function HistoryPage() {
  return (
    <Suspense fallback={null}>
      <HistoryContent />
    </Suspense>
  );
}
