"use client";

import type { Task1ChartData } from "@/lib/ielts-content";

const SERIES_COLORS = [
  "#4f46e5",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describePieSlice(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return [
    "M",
    cx,
    cy,
    "L",
    start.x.toFixed(2),
    start.y.toFixed(2),
    "A",
    r,
    r,
    0,
    largeArc,
    0,
    end.x.toFixed(2),
    end.y.toFixed(2),
    "Z",
  ].join(" ");
}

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

  if (data.chartType === "line") {
    const width = 520;
    const height = 240;
    const padL = 44;
    const padR = 20;
    const padT = 18;
    const padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const allVals = data.series.flatMap((s) => s.values);
    const maxVal = Math.max(10, ...allVals);
    const roundedMax = Math.ceil(maxVal / 10) * 10;
    const gridTicks = [0, 0.25, 0.5, 0.75, 1];
    const xCount = Math.max(1, data.categories.length - 1);

    const xFor = (i: number) =>
      padL + (data.categories.length <= 1 ? plotW / 2 : (i / xCount) * plotW);
    const yFor = (val: number) =>
      padT + plotH - (Math.max(0, val) / roundedMax) * plotH;

    return (
      <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Line Graph ({data.unit})
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {data.series.map((s, idx) => (
              <div
                key={s.name}
                className="flex items-center gap-1.5 text-xs font-medium text-slate-700"
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length],
                  }}
                />
                {s.name}
              </div>
            ))}
          </div>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label="Academic Task 1 Line Graph"
        >
          {gridTicks.map((t) => {
            const y = padT + plotH * (1 - t);
            const label = Math.round(roundedMax * t);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={y}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-700"
                  strokeDasharray={t === 0 ? undefined : "3 3"}
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px]"
                >
                  {label}
                  {data.unit === "%" ? "%" : ""}
                </text>
              </g>
            );
          })}

          {data.categories.map((cat, idx) => (
            <text
              key={cat}
              x={xFor(idx)}
              y={height - 10}
              textAnchor="middle"
              className="fill-slate-600 text-[11px] font-medium"
            >
              {cat}
            </text>
          ))}

          {data.series.map((s, sIdx) => {
            const color = SERIES_COLORS[sIdx % SERIES_COLORS.length];
            const points = data.categories
              .map((_, i) => `${xFor(i).toFixed(1)},${yFor(s.values[i] ?? 0).toFixed(1)}`)
              .join(" ");
            return (
              <g key={s.name}>
                <polyline
                  fill="none"
                  stroke={color}
                  strokeWidth={2.5}
                  points={points}
                />
                {data.categories.map((_, i) => {
                  const val = s.values[i] ?? 0;
                  const cx = xFor(i);
                  const cy = yFor(val);
                  return (
                    <g key={i}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={4}
                        className="fill-white dark:fill-slate-900"
                        stroke={color}
                        strokeWidth={2.2}
                      />
                      <text
                        x={cx}
                        y={cy - 8}
                        textAnchor="middle"
                        className="fill-slate-700 text-[9px] font-semibold"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  if (data.chartType === "pie") {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Pie Charts ({data.unit})
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {data.categories.map((cat, idx) => (
              <div
                key={cat}
                className="flex items-center gap-1.5 text-xs font-medium text-slate-700"
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{
                    backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length],
                  }}
                />
                {cat}
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {data.series.map((s) => {
            const total = s.values.reduce((acc, v) => acc + Math.max(0, v), 0) || 1;
            const slices = s.values.reduce<
              Array<{
                cat: string;
                val: number;
                startAngle: number;
                endAngle: number;
                color: string;
              }>
            >((acc, rawVal, idx) => {
              const val = Math.max(0, rawVal);
              const prevEnd = acc[acc.length - 1]?.endAngle ?? 0;
              const angle = (val / total) * 359.99;
              acc.push({
                cat: data.categories[idx] ?? `Item ${idx + 1}`,
                val,
                startAngle: prevEnd,
                endAngle: prevEnd + angle,
                color: SERIES_COLORS[idx % SERIES_COLORS.length],
              });
              return acc;
            }, []);

            return (
              <div
                key={s.name}
                className="flex flex-col items-center rounded-lg bg-slate-50/70 p-3 border border-slate-100"
              >
                <div className="text-xs font-bold text-slate-800 mb-2">
                  {s.name}
                </div>
                <svg
                  viewBox="0 0 180 180"
                  className="h-40 w-40"
                  role="img"
                  aria-label={`Pie chart for ${s.name}`}
                >
                  {slices.map((sl) => (
                    <path
                      key={sl.cat}
                      d={describePieSlice(90, 90, 74, sl.startAngle, sl.endAngle)}
                      fill={sl.color}
                      className="stroke-white dark:stroke-slate-900"
                      strokeWidth={1.5}
                    />
                  ))}
                  <circle
                    cx={90}
                    cy={90}
                    r={26}
                    className="fill-slate-50 dark:fill-slate-900"
                  />
                </svg>
                <div className="mt-2 grid w-full grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-700">
                  {slices.map((sl) => (
                    <div
                      key={sl.cat}
                      className="flex items-center justify-between gap-1"
                    >
                      <span className="truncate">{sl.cat}</span>
                      <span className="font-bold tabular-nums">
                        {sl.val}
                        {data.unit === "%" ? "%" : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const maxVal = Math.max(10, ...data.series.flatMap((s) => s.values));
  const roundedMax = Math.ceil(maxVal / 10) * 10;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Values ({data.unit})
        </span>
        <div className="flex flex-wrap items-center gap-3">
          {data.series.map((s, idx) => (
            <div
              key={s.name}
              className="flex items-center gap-1.5 text-xs font-medium text-slate-700"
            >
              <span
                className="inline-block h-2.5 w-2.5 rounded-sm"
                style={{
                  backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length],
                }}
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
                          backgroundColor:
                            SERIES_COLORS[sIdx % SERIES_COLORS.length],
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
  const header = `Chart Type: ${data.chartType.toUpperCase()} | Category | ${data.series.map((s) => s.name).join(" | ")} (Unit: ${data.unit})`;
  const rows = data.categories.map(
    (cat, idx) =>
      `${cat} | ${data.series.map((s) => `${s.values[idx] ?? 0}${data.unit === "%" ? "%" : ""}`).join(" | ")}`
  );
  return [header, ...rows].join("\n");
}
