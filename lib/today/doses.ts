// Doses of the "Today" screen: medications of the shown day plus that day's marks (Moscow day).
import { byTime, moscowNow } from "@/lib/courses/schedule";
import type { Medication } from "@/lib/courses/types";
import type { DayKind } from "@/lib/today/day";

export type MarkStatus = "taken" | "skipped";

/** dose_marks.status sent by the screen; anything else is refused. */
export function parseMarkStatus(value: unknown): MarkStatus | null {
  return value === "taken" || value === "skipped" ? value : null;
}

/** A dose mark as shown on the card. */
export interface DoseMark {
  status: MarkStatus;
  /** Time of the mark, "HH:MM" in Moscow time. */
  time: string;
  /** "вы", the member's name or "участник курса". */
  author: string;
  /** true — the mark was already in the database (loaded or found after 23505); false — made in this window. */
  already: boolean;
}

export interface TodayDose {
  /** medications.id */
  id: string;
  /** Medication name, or «Кормление N» for a feeding. */
  title: string;
  /** Dose with the note: «250 мг перорально с едой», «50 гр Royal Canin…» for a feeding. */
  dose: string;
  /** Scheduled time, "HH:MM". */
  time: string;
  mark: DoseMark | null;
}

/** A dose_marks row with the author's profile. */
export interface MarkRow {
  medicationId: string;
  status?: string | null;
  takenAt: string;
  markedBy: string | null;
  authorName: string | null;
}

export const UNKNOWN_AUTHOR = "участник курса";

/** "вы" for the current user, otherwise the profile name; a deleted user or an empty name is "участник курса". */
export function markAuthorLabel(markedBy: string | null, authorName: string | null, userId: string): string {
  if (markedBy !== null && markedBy === userId) return "вы";
  const name = authorName?.trim();
  return markedBy !== null && name ? name : UNKNOWN_AUTHOR;
}

/** A database mark -> card mark; taken_at is shown in Moscow time, like the mark's day. Unknown status = taken. */
export function toDoseMark(row: Omit<MarkRow, "medicationId">, userId: string, already: boolean): DoseMark {
  return {
    status: row.status === "skipped" ? "skipped" : "taken",
    time: moscowNow(new Date(row.takenAt)).time,
    author: markAuthorLabel(row.markedBy, row.authorName, userId),
    already,
  };
}

/** Card title: the medication name; a feeding is «Кормление N», N — its number among the day's feedings by time. */
export function doseTitles(medications: Medication[]): Map<string, string> {
  const titles = new Map<string, string>();
  let feeding = 0;
  for (const m of byTime(medications)) {
    titles.set(m.id, m.kind === "feeding" ? `Кормление ${++feeding}` : m.name);
  }
  return titles;
}

/** Dose line of the card: dose, then the food name for a feeding, then the note. */
export function doseLine(m: Pick<Medication, "name" | "dose" | "kind" | "note">): string {
  return [m.dose, m.kind === "feeding" ? m.name : null, m.note].filter(Boolean).join(" ");
}

/** Medications of the day sorted by time with that day's marks (at most one mark per medication and day). */
export function toTodayDoses(medications: Medication[], marks: MarkRow[], userId: string): TodayDose[] {
  const titles = doseTitles(medications);
  return byTime(medications).map((m) => {
    const row = marks.find((r) => r.medicationId === m.id);
    return {
      id: m.id,
      title: titles.get(m.id) ?? m.name,
      dose: doseLine(m),
      time: m.doseTime,
      mark: row ? toDoseMark(row, userId, true) : null,
    };
  });
}

/** The nearest dose not marked yet (first by time without a mark): the Current card. */
export function currentDoseId(doses: { id: string; time: string; taken: boolean }[]): string | undefined {
  return byTime(doses.map((d) => ({ ...d, doseTime: d.time }))).find((d) => !d.taken)?.id;
}

/** Dose Card states: UI-kit Taken / Current / Upcoming, plus skipped and missed (a past day without a mark). */
export type DoseCardState = "taken" | "skipped" | "current" | "upcoming" | "missed";

/**
 * State of a dose on the shown day. Only today has a Current card (the first unmarked dose by time);
 * past days are view-only (unmarked = missed), future days are all upcoming.
 */
export function cardState(
  dose: { id: string; mark: Pick<DoseMark, "status"> | null },
  kind: DayKind,
  currentId: string | undefined,
): DoseCardState {
  if (dose.mark) return dose.mark.status;
  if (kind === "past") return "missed";
  if (kind === "future") return "upcoming";
  return dose.id === currentId ? "current" : "upcoming";
}

/** Marked doses (taken and skipped, by time) go to the stack; the rest stay in the list. */
export function splitStack<T extends { state: DoseCardState; time: string }>(cards: T[]): { stack: T[]; rest: T[] } {
  const sorted = [...cards].sort((a, b) => a.time.localeCompare(b.time));
  return {
    stack: sorted.filter((c) => c.state === "taken" || c.state === "skipped"),
    rest: sorted.filter((c) => c.state !== "taken" && c.state !== "skipped"),
  };
}

/** Result of the markDose server action. */
export type MarkResult =
  | { status: "marked"; mark: DoseMark }
  /** mark is null when the existing mark could not be read back. */
  | { status: "already"; mark: DoseMark | null; message: string }
  | { status: "error"; message: string };

/** "Принято в 09:04 · вы" / "Уже принято в 09:04 · Анна" / "Уже пропущено в 09:04 · Анна". */
export function markLabel(mark: DoseMark): string {
  const verb = mark.status === "skipped" ? "пропущено" : "принято";
  return `${mark.already ? `Уже ${verb}` : verb[0].toUpperCase() + verb.slice(1)} в ${mark.time} · ${mark.author}`;
}

/** First word of the dose line: «Принято», «Пропущено», «Не отмечено» (nothing for current / upcoming). */
export const STATE_PREFIX: Partial<Record<DoseCardState, string>> = {
  taken: "Принято",
  skipped: "Пропущено",
  missed: "Не отмечено",
};
