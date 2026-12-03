export const TARGET_OVERALL_BAND = Number(
  process.env.NEXT_PUBLIC_TARGET_BAND ?? "6.5"
);
export const MIN_SUBTEST_BAND = Number(
  process.env.NEXT_PUBLIC_MIN_SUBTEST_BAND ?? "5.5"
);
export const EXAM_DATE_ISO =
  process.env.NEXT_PUBLIC_EXAM_DATE ?? "2026-12-12";

export type SubtestStatus = "none" | "below_floor" | "above_floor" | "on_target";

/**
 * Official IELTS rounding:
 * - Fraction < 0.25 -> .0
 * - 0.25 <= Fraction < 0.75 -> .5
 * - Fraction >= 0.75 -> next whole band
 */
export function roundIeltsBand(raw: number): number {
  const clamped = Math.max(0, Math.min(9, raw));
  const whole = Math.floor(clamped);
  const frac = clamped - whole;
  if (frac < 0.25) return whole;
  if (frac < 0.75) return whole + 0.5;
  return Math.min(9, whole + 1);
}

export function calculateOverallBand(scores: Array<number | null | undefined>): number | null {
  const valid = scores.filter((v): v is number => typeof v === "number" && !Number.isNaN(v));
  if (valid.length === 0) return null;
  const avg = valid.reduce((acc, v) => acc + v, 0) / valid.length;
  return roundIeltsBand(avg);
}

/**
 * Official IELTS Academic Writing weighting:
 * Task 1 = 1/3 weight, Task 2 = 2/3 weight, rounded to nearest 0.5 band.
 */
export function calculateWritingCombinedBand(
  task1Band: number,
  task2Band: number
): number {
  return roundIeltsBand((task1Band + task2Band * 2) / 3);
}

export function evaluateExamOutcome(scores: {
  listening: number;
  reading: number;
  writing: number;
  speaking: number;
}): {
  overallBand: number;
  anyBelowFloor: boolean;
  passedGoal: boolean;
  belowFloorModules: string[];
} {
  const overallBand =
    calculateOverallBand([
      scores.listening,
      scores.reading,
      scores.writing,
      scores.speaking,
    ]) ?? 0;

  const entries: Array<[string, number]> = [
    ["Listening", scores.listening],
    ["Reading", scores.reading],
    ["Writing", scores.writing],
    ["Speaking", scores.speaking],
  ];
  const belowFloorModules = entries
    .filter(([, band]) => band < MIN_SUBTEST_BAND)
    .map(([name]) => name);

  const anyBelowFloor = belowFloorModules.length > 0;
  const passedGoal = !anyBelowFloor && overallBand >= TARGET_OVERALL_BAND;

  return {
    overallBand,
    anyBelowFloor,
    passedGoal,
    belowFloorModules,
  };
}

export function getSubtestStatus(band: number | null): SubtestStatus {
  if (band === null || Number.isNaN(band)) return "none";
  if (band < MIN_SUBTEST_BAND) return "below_floor";
  if (band < TARGET_OVERALL_BAND) return "above_floor";
  return "on_target";
}

/**
 * Scales any passage question count to the official 40-question
 * IELTS Academic Reading Band conversion table.
 */
export function rawScoreToAcademicReadingBand(correct: number, total: number): number {
  if (total <= 0) return 0;
  const scaled = Math.round((Math.max(0, Math.min(correct, total)) / total) * 40);
  if (scaled >= 39) return 9.0;
  if (scaled >= 37) return 8.5;
  if (scaled >= 35) return 8.0;
  if (scaled >= 33) return 7.5;
  if (scaled >= 30) return 7.0;
  if (scaled >= 27) return 6.5;
  if (scaled >= 23) return 6.0;
  if (scaled >= 19) return 5.5;
  if (scaled >= 15) return 5.0;
  if (scaled >= 13) return 4.5;
  if (scaled >= 10) return 4.0;
  if (scaled >= 8) return 3.5;
  if (scaled >= 6) return 3.0;
  if (scaled >= 4) return 2.5;
  return scaled > 0 ? 2.0 : 0;
}

/**
 * Scales any listening exercise count to the official 40-question
 * IELTS Listening Band conversion table.
 */
export function rawScoreToListeningBand(correct: number, total: number): number {
  if (total <= 0) return 0;
  const scaled = Math.round((Math.max(0, Math.min(correct, total)) / total) * 40);
  if (scaled >= 39) return 9.0;
  if (scaled >= 37) return 8.5;
  if (scaled >= 35) return 8.0;
  if (scaled >= 32) return 7.5;
  if (scaled >= 30) return 7.0;
  if (scaled >= 26) return 6.5;
  if (scaled >= 23) return 6.0;
  if (scaled >= 18) return 5.5;
  if (scaled >= 16) return 5.0;
  if (scaled >= 13) return 4.5;
  if (scaled >= 10) return 4.0;
  if (scaled >= 8) return 3.5;
  if (scaled >= 6) return 3.0;
  if (scaled >= 4) return 2.5;
  return scaled > 0 ? 2.0 : 0;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function daysUntilExam(now: Date = new Date()): number {
  const [y, m, d] = EXAM_DATE_ISO.split("-").map(Number);
  const examUtc = Date.UTC(y, (m || 12) - 1, d || 12);
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.max(0, Math.ceil((examUtc - todayUtc) / 86_400_000));
}

export function formatBand(band: number | null | undefined): string {
  if (band === null || band === undefined || Number.isNaN(band)) return "—";
  return band.toFixed(1);
}
