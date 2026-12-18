// Plan stages on the "Today" screen: which medications belong to the shown day of the course.
import { courseProgress } from "@/lib/courses/schedule";

/** Days of a plan stage, 1-based and inclusive (course_stages.day_from / day_to). */
export interface StageDays {
  dayFrom: number;
  dayTo: number;
}

/**
 * The course day shown on "Today": today's day of an active course,
 * day 1 before the course starts, the last day after it ends.
 */
export function planDay(startDate: string, endDate: string, today: string): number {
  const progress = courseProgress(startDate, endDate, today);
  if (progress.kind === "active") return progress.day;
  return progress.kind === "upcoming" ? 1 : progress.total;
}

export function stageCovers(stage: StageDays | null | undefined, day: number): boolean {
  return stage != null && stage.dayFrom <= day && day <= stage.dayTo;
}

/** Medications whose stage covers the day; a medication without a known stage is not shown. */
export function medicationsForDay<T extends { id: string }>(
  medications: T[],
  stageOf: ReadonlyMap<string, StageDays>,
  day: number,
): T[] {
  return medications.filter((m) => stageCovers(stageOf.get(m.id), day));
}

export type MarkRefusal = "inactive" | "other_stage" | null;

/** Why a dose cannot be marked today: the course is not running, or the medication is from another stage. */
export function markRefusal(
  course: { startDate: string; endDate: string },
  stage: StageDays | null | undefined,
  today: string,
): MarkRefusal {
  const progress = courseProgress(course.startDate, course.endDate, today);
  if (progress.kind !== "active") return "inactive";
  return stageCovers(stage, progress.day) ? null : "other_stage";
}
