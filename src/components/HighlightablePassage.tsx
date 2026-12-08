"use client";

import { useMemo, useState } from "react";
import { Highlighter, RotateCcw } from "lucide-react";

interface Paragraph {
  label: string;
  text: string;
}

function splitSentences(text: string): string[] {
  // Split cleanly into clickable sentences while preserving punctuation
  const parts = text.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g);
  return parts ? parts.map((s) => s.trim()).filter(Boolean) : [text];
}

export function HighlightablePassage({
  passageId,
  paragraphs,
}: {
  passageId: string;
  paragraphs: Paragraph[];
}) {
  const [highlighted, setHighlighted] = useState<Record<string, boolean>>({});

  const parsed = useMemo(
    () =>
      paragraphs.map((p) => ({
        label: p.label,
        sentences: splitSentences(p.text),
      })),
    [paragraphs]
  );

  const count = Object.entries(highlighted).filter(
    ([key, val]) => val && key.startsWith(`${passageId}:`)
  ).length;

  function toggleSentence(key: string) {
    setHighlighted((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function clearHighlights() {
    setHighlighted((prev) => {
      const next: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith(`${passageId}:`)) next[k] = v;
      }
      return next;
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50/70 border border-amber-200/70 px-3 py-1.5 text-[11px] text-amber-900">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Highlighter className="h-3.5 w-3.5 text-amber-600" />
          Click any sentence to highlight evidence (computer-delivered IELTS tool)
        </span>
        {count > 0 && (
          <button
            type="button"
            onClick={clearHighlights}
            className="inline-flex items-center gap-1 font-semibold text-amber-800 hover:underline"
          >
            <RotateCcw className="h-3 w-3" />
            Clear ({count})
          </button>
        )}
      </div>

      <div className="space-y-4">
        {parsed.map((para) => (
          <div key={para.label} className="flex gap-3">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-bold text-slate-700">
              {para.label}
            </span>
            <p className="text-sm leading-relaxed text-slate-800">
              {para.sentences.map((sentence, idx) => {
                const key = `${passageId}:${para.label}:${idx}`;
                const isLit = Boolean(highlighted[key]);
                return (
                  <span
                    key={key}
                    onClick={() => toggleSentence(key)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleSentence(key);
                      }
                    }}
                    className={`cursor-pointer rounded-xs px-0.5 transition-colors ${
                      isLit
                        ? "bg-amber-200/90 text-slate-950 dark:bg-amber-500/35 dark:text-amber-100"
                        : "hover:bg-amber-100/50 dark:hover:bg-amber-500/20"
                    }`}
                  >
                    {sentence}{" "}
                  </span>
                );
              })}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
