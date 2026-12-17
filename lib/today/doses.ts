// Doses of the "Today" screen: medications of a course plus today's marks (Moscow day).
import { byTime, moscowNow } from "@/lib/courses/schedule";
import type { Medication } from "@/lib/courses/types";

/** A dose mark as shown on the card. */
export interface DoseMark {
  /** Time the dose was given, "HH:MM" in Moscow time. */
  time: string;
  /** "вы", the helper's name or "участник курса". */
  author: string;
  /** true — the mark was already in the database (loaded or found after 23505); false — made in this window. */
  already: boolean;
}

export interface TodayDose {
  /** medications.id */
  id: string;
  name: string;
  dose: string;
  /** Scheduled time, "HH:MM". */
  time: string;
  mark: DoseMark | null;
}

/** A dose_marks row with the author's profile. */
export interface MarkRow {
  medicationId: string;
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

/** A database mark -> card mark; taken_at is shown in Moscow time, like the mark's day. */
export function toDoseMark(row: Omit<MarkRow, "medicationId">, userId: string, already: boolean): DoseMark {
  return {
    time: moscowNow(new Date(row.takenAt)).time,
    author: markAuthorLabel(row.markedBy, row.authorName, userId),
    already,
  };
}

/** Medications sorted by time with today's marks attached (at most one mark per medication and day). */
export function toTodayDoses(medications: Medication[], marks: MarkRow[], userId: string): TodayDose[] {
  return byTime(medications).map((m) => {
    const row = marks.find((r) => r.medicationId === m.id);
    return {
      id: m.id,
      name: m.name,
      dose: m.dose,
      time: m.doseTime,
      mark: row ? toDoseMark(row, userId, true) : null,
    };
  });
}

/** The nearest dose not given yet (first by time without a mark): the Current card. */
export function currentDoseId(doses: { id: string; time: string; taken: boolean }[]): string | undefined {
  return byTime(doses.map((d) => ({ ...d, doseTime: d.time }))).find((d) => !d.taken)?.id;
}

/** Result of the markDose server action. */
export type MarkResult =
  | { status: "marked"; mark: DoseMark }
  /** mark is null when the existing mark could not be read back. */
  | { status: "already"; mark: DoseMark | null; message: string }
  | { status: "error"; message: string };

/** "Дано в 09:04 · вы" / "Уже дано в 09:04 · Анна". */
export function markLabel(mark: DoseMark): string {
  return `${mark.already ? "Уже дано" : "Дано"} в ${mark.time} · ${mark.author}`;
}
