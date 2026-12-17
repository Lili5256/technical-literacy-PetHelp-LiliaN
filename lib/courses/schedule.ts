// Course progress and next dose in Moscow time (the same day boundary as dose_marks in the database).
import type { Medication } from "@/lib/courses/types";

const MOSCOW = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Moscow",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Current Moscow date "YYYY-MM-DD" and time "HH:MM". */
export function moscowNow(now: Date): { date: string; time: string } {
  const parts = Object.fromEntries(MOSCOW.formatToParts(now).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

function dayNumber(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** "2026-12-20" -> "20.12". */
export function shortDate(isoDate: string): string {
  const [, m, d] = isoDate.split("-");
  return `${d}.${m}`;
}

/** "2026-12-20" -> "20.12.2026". */
export function fullDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  return `${d}.${m}.${y}`;
}

export type CourseProgress =
  | { kind: "upcoming"; total: number }
  | { kind: "active"; day: number; total: number }
  | { kind: "finished"; total: number };

export function courseProgress(startDate: string, endDate: string, today: string): CourseProgress {
  const start = dayNumber(startDate);
  const total = dayNumber(endDate) - start + 1;
  const current = dayNumber(today);
  if (current < start) return { kind: "upcoming", total };
  if (current > start + total - 1) return { kind: "finished", total };
  return { kind: "active", day: current - start + 1, total };
}

export function progressLabel(progress: CourseProgress, startDate: string): string {
  switch (progress.kind) {
    case "upcoming":
      return `Начнётся ${shortDate(startDate)}`;
    case "finished":
      return "Курс завершён";
    default:
      return `День ${progress.day} из ${progress.total}`;
  }
}

/** Medications sorted by time of day. */
export function byTime<T extends Pick<Medication, "doseTime">>(medications: T[]): T[] {
  return [...medications].sort((a, b) => a.doseTime.localeCompare(b.doseTime));
}

/** "Следующий приём …" line, or null when the course is over or has no medications. */
export function nextDoseLabel(
  medications: Pick<Medication, "name" | "doseTime">[],
  startDate: string,
  endDate: string,
  now: Date,
): string | null {
  const sorted = byTime(medications);
  if (sorted.length === 0) return null;
  const { date, time } = moscowNow(now);
  const progress = courseProgress(startDate, endDate, date);
  const first = sorted[0];

  if (progress.kind === "finished") return null;
  if (progress.kind === "upcoming") return `Первый приём ${shortDate(startDate)} в ${first.doseTime} · ${first.name}`;

  const today = sorted.find((m) => m.doseTime >= time);
  if (today) return `Следующий приём ${today.doseTime} · ${today.name}`;
  if (progress.day < progress.total) return `Следующий приём завтра ${first.doseTime} · ${first.name}`;
  return null;
}
