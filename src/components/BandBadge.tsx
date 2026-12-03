"use client";

import {
  formatBand,
  getSubtestStatus,
  MIN_SUBTEST_BAND,
  TARGET_OVERALL_BAND,
} from "@/lib/ielts-scoring";

export function BandBadge({
  band,
  size = "md",
}: {
  band: number | null | undefined;
  size?: "sm" | "md" | "lg";
}) {
  const status = getSubtestStatus(band ?? null);

  const colorClasses = {
    none: "border-slate-200 bg-slate-100 text-slate-500",
    below_floor: "border-rose-200 bg-rose-50 text-rose-700",
    above_floor: "border-amber-200 bg-amber-50 text-amber-800",
    on_target: "border-emerald-200 bg-emerald-50 text-emerald-700",
  }[status];

  const sizeClasses = {
    sm: "px-2 py-0.5 text-xs",
    md: "px-2.5 py-1 text-sm",
    lg: "px-3.5 py-1.5 text-xl",
  }[size];

  return (
    <span
      className={`inline-flex items-center font-bold rounded-full border ${colorClasses} ${sizeClasses}`}
    >
      Band {formatBand(band)}
    </span>
  );
}

export function StatusPill({ band }: { band: number | null | undefined }) {
  const status = getSubtestStatus(band ?? null);

  if (status === "none") {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
        Not practiced yet
      </span>
    );
  }
  if (status === "below_floor") {
    return (
      <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
        Below {MIN_SUBTEST_BAND.toFixed(1)} floor — Priority!
      </span>
    );
  }
  if (status === "above_floor") {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
        Safe floor (≥{MIN_SUBTEST_BAND.toFixed(1)}) · Push to {TARGET_OVERALL_BAND.toFixed(1)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
      On target (≥{TARGET_OVERALL_BAND.toFixed(1)})
    </span>
  );
}
