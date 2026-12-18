// The day shown on "Today": ?date= within the course, arrows to the neighbouring days. Dates are "YYYY-MM-DD".

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar date in "YYYY-MM-DD" (no 2026-02-30). */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** The date `days` days after `date`. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function clamp(date: string, startDate: string, endDate: string): string {
  if (date < startDate) return startDate;
  if (date > endDate) return endDate;
  return date;
}

/**
 * The shown day: a valid ?date= moved into the course; without it — today, moved into the course
 * (a course that has not started shows its first day, a finished one — its last day).
 */
export function resolveDate(param: unknown, startDate: string, endDate: string, today: string): string {
  return clamp(isIsoDate(param) ? param : today, startDate, endDate);
}

/** Neighbouring days for the arrows; null outside the course. */
export function dayNav(date: string, startDate: string, endDate: string): { prev: string | null; next: string | null } {
  return {
    prev: date > startDate ? addDays(date, -1) : null,
    next: date < endDate ? addDays(date, 1) : null,
  };
}

export type DayKind = "past" | "today" | "future";

/** Past days are view-only, future days have no buttons; only today can be marked. */
export function dayKind(date: string, today: string): DayKind {
  if (date < today) return "past";
  return date === today ? "today" : "future";
}
