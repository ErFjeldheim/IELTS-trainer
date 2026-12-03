"use client";

import type { Task1ChartData } from "@/lib/ielts-content";

const SERIES_COLORS = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b"];

export function Task1Visual({ data }: { data: Task1ChartData }) {
  if (data.chartType === "table") {
    return (
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-2.5 text-left font-semibold text-slate-700">
                Category
              </th>
              {data.series.map((s) => (
                <th
                  key={s.name}
                  className="px-4 py-2.5 text-right font-semibold text-slate-700"
                >
                  {s.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.categories.map((cat, idx) => (
              <tr key={cat} className="hover:bg-slate-50/70">
                <td className="px-4 py-2.5 font-medium text-slate-800">{cat}</td>
                {data.series.map((s) => (
                  <td
                    key={s.name}
                    className="px-4 py-2.5 text-right tabular-nums text-slate-700"
                  >
                    {s.values[idx] ?? 0}
                    {data.unit === "%" ? "%" : ` ${data.unit}`}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const maxVal = Math.max(
    10,
    ...data.series.flatMap((s) => s.values)
  );
  const roundedMax = Math.ceil(maxVal / 10) * 10;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Values ({data.unit})
        </span>
        <div className="flex flex-wrap items-center gap-3">
          {data.series.map((s, idx) => (
            <div key={s.name} className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <span
                className="inline-block h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
              />
              {s.name}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {data.categories.map((cat, cIdx) => (
          <div key={cat} className="space-y-1">
            <div className="text-xs font-semibold text-slate-700">{cat}</div>
            <div className="space-y-1">
              {data.series.map((s, sIdx) => {
                const val = s.values[cIdx] ?? 0;
                const widthPct = Math.max(2, (val / roundedMax) * 100);
                return (
                  <div key={s.name} className="flex items-center gap-2">
                    <span className="w-16 shrink-0 text-[11px] text-slate-500">
                      {s.name}
                    </span>
                    <div className="h-4 flex-1 overflow-hidden rounded bg-slate-100">
                      <div
                        className="h-full rounded transition-all"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: SERIES_COLORS[sIdx % SERIES_COLORS.length],
                        }}
                      />
                    </div>
                    <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums text-slate-700">
                      {val}
                      {data.unit === "%" ? "%" : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function formatTask1DataSummary(data?: Task1ChartData): string | undefined {
  if (!data) return undefined;
  const header = `Category | ${data.series.map((s) => s.name).join(" | ")} (Unit: ${data.unit})`;
  const rows = data.categories.map(
    (cat, idx) =>
      `${cat} | ${data.series.map((s) => `${s.values[idx] ?? 0}${data.unit === "%" ? "%" : ""}`).join(" | ")}`
  );
  return [header, ...rows].join("\n");
}
