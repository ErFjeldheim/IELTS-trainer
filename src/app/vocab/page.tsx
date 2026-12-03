"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Circle,
  Layers,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { RoadmapStepBanner } from "@/components/RoadmapStepBanner";

interface VocabItem {
  id: number;
  term: string;
  partOfSpeech: string;
  definition: string;
  example: string;
  upgradeFrom: string | null;
  category: string;
  mastered: boolean;
  reviewCount: number;
}

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "writing_task1", label: "Writing Task 1" },
  { id: "writing_task2", label: "Writing Task 2" },
  { id: "speaking", label: "Speaking" },
  { id: "reading", label: "Reading" },
  { id: "general", label: "General" },
];

function VocabBankContent() {
  const searchParams = useSearchParams();
  const roadmapStepId = searchParams.get("roadmapStep");
  const requestedCategory = searchParams.get("category");
  const initialCategory = CATEGORIES.some((c) => c.id === requestedCategory)
    ? (requestedCategory as string)
    : "all";
  const initialQuizMode = searchParams.get("quiz") === "1";

  const [items, setItems] = useState<VocabItem[]>([]);
  const [category, setCategory] = useState(initialCategory);
  const [search, setSearch] = useState("");
  const [quizMode, setQuizMode] = useState(initialQuizMode);
  const [quizIdx, setQuizIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [term, setTerm] = useState("");
  const [upgradeFrom, setUpgradeFrom] = useState("");
  const [definition, setDefinition] = useState("");
  const [example, setExample] = useState("");
  const [newCategory, setNewCategory] = useState("writing_task2");

  useEffect(() => {
    let active = true;
    fetch("/api/vocab")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json) setItems(json.items ?? []);
      })
      .catch(() => {
        // ignore network errors
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.definition.toLowerCase().includes(q) ||
        (item.upgradeFrom ?? "").toLowerCase().includes(q)
      );
    });
  }, [items, category, search]);

  const unmastered = useMemo(
    () => filtered.filter((i) => !i.mastered),
    [filtered]
  );
  const quizDeck = unmastered.length > 0 ? unmastered : filtered;
  const currentCard = quizDeck[quizIdx % Math.max(1, quizDeck.length)];

  async function toggleMastered(item: VocabItem) {
    const res = await fetch(`/api/vocab/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mastered: !item.mastered,
        incrementReview: true,
      }),
    });
    if (res.ok) {
      const { item: updated } = await res.json();
      setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    }
  }

  async function deleteItem(id: number) {
    const res = await fetch(`/api/vocab/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((x) => x.id !== id));
    }
  }

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/vocab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        term,
        upgradeFrom: upgradeFrom || null,
        definition,
        example,
        category: newCategory,
      }),
    });
    if (res.ok) {
      const { item } = await res.json();
      setItems((prev) => [item, ...prev]);
      setTerm("");
      setUpgradeFrom("");
      setDefinition("");
      setExample("");
      setShowAdd(false);
    }
  }

  return (
    <div className="space-y-6">
      <RoadmapStepBanner stepId={roadmapStepId} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Academic Vocab &amp; Collocation Bank
          </h1>
          <p className="text-sm text-slate-600">
            Band 6.5–7.5 academic upgrades pre-seeded &amp; collected from your AI Writing/Speaking evaluations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setQuizMode((q) => !q);
              setQuizIdx(0);
              setRevealed(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Layers className="h-3.5 w-3.5" />
            {quizMode ? "Back to List" : "Flashcard Drill"}
          </button>
          <button
            onClick={() => setShowAdd((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Expression
          </button>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={addItem}
          className="grid gap-3 rounded-xl border border-indigo-200 bg-white p-5 sm:grid-cols-2"
        >
          <input
            required
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Academic phrase (e.g., mitigate the adverse effects)"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            value={upgradeFrom}
            onChange={(e) => setUpgradeFrom(e.target.value)}
            placeholder="Replaces basic phrase (optional, e.g., reduce bad effects)"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            required
            value={definition}
            onChange={(e) => setDefinition(e.target.value)}
            placeholder="Clear meaning / definition"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            {CATEGORIES.filter((c) => c.id !== "all").map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <input
            required
            value={example}
            onChange={(e) => setExample(e.target.value)}
            placeholder="Example sentence in IELTS Academic context"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
          />
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-lg border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Save to Bank
            </button>
          </div>
        </form>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={`rounded-lg border px-3 py-1 text-xs font-medium ${
                category === c.id
                  ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search phrases..."
            className="rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs"
          />
        </div>
      </div>

      {quizMode && currentCard ? (
        <div className="mx-auto max-w-xl rounded-2xl border border-indigo-200 bg-white p-8 text-center shadow-xs space-y-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
            Flashcard {(quizIdx % quizDeck.length) + 1} / {quizDeck.length} ·{" "}
            {currentCard.category.replace("_", " ")}
          </div>

          {currentCard.upgradeFrom && (
            <div className="text-xs text-slate-500">
              How do you upgrade{" "}
              <span className="font-semibold text-slate-800">
                &ldquo;{currentCard.upgradeFrom}&rdquo;
              </span>{" "}
              to Band 7.0?
            </div>
          )}

          <div className="text-2xl font-extrabold text-slate-900">
            {revealed ? currentCard.term : currentCard.definition}
          </div>

          {revealed ? (
            <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
              <p className="italic">&ldquo;{currentCard.example}&rdquo;</p>
            </div>
          ) : (
            <button
              onClick={() => setRevealed(true)}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Reveal Band 7 Phrase &amp; Example
            </button>
          )}

          {revealed && (
            <div className="flex justify-center gap-3 pt-2">
              <button
                onClick={() => {
                  setRevealed(false);
                  setQuizIdx((i) => i + 1);
                }}
                className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900"
              >
                Review Again Later
              </button>
              <button
                onClick={async () => {
                  if (!currentCard.mastered) await toggleMastered(currentCard);
                  setRevealed(false);
                  setQuizIdx((i) => i + 1);
                }}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Got It — Mark Mastered
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl border bg-white p-4 flex flex-col justify-between gap-3 ${
                item.mastered
                  ? "border-emerald-200 bg-emerald-50/20"
                  : "border-slate-200"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-base font-bold text-slate-900">
                      {item.term}
                    </div>
                    {item.upgradeFrom && (
                      <div className="text-xs text-indigo-600">
                        Upgrades: &ldquo;{item.upgradeFrom}&rdquo;
                      </div>
                    )}
                  </div>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                    {item.category.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">{item.definition}</p>
                <p className="mt-1.5 text-xs italic text-slate-700">
                  &ldquo;{item.example}&rdquo;
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                <button
                  onClick={() => toggleMastered(item)}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    item.mastered ? "text-emerald-700" : "text-slate-600 hover:text-indigo-600"
                  }`}
                >
                  {item.mastered ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Circle className="h-4 w-4" />
                  )}
                  {item.mastered ? "Mastered" : "Mark as mastered"}
                </button>
                <button
                  onClick={() => deleteItem(item.id)}
                  className="text-slate-400 hover:text-rose-600"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function VocabPage() {
  return (
    <Suspense fallback={null}>
      <VocabBankContent />
    </Suspense>
  );
}
