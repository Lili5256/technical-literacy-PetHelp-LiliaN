// Maps errors of inserting a dose mark to Russian messages.
// Raw database text (duplicate key…, violates…, PGRST…) is never returned.
import type { DbErrorLike } from "@/lib/courses/db-errors";

export const MARK_ERROR_MESSAGES = {
  already: "Этот приём уже отмечен",
  failed: "Не удалось отметить приём. Попробуйте ещё раз",
  forbidden: "Не удалось отметить приём: курс не найден или у вас нет доступа",
  inactive: "Сегодня приёмов по этому курсу нет",
  otherStage: "Этого приёма нет в плане на сегодня: он из другого этапа лечения",
} as const;

export type MarkErrorKind = "already" | "forbidden" | "failed";

export interface MappedMarkError {
  kind: MarkErrorKind;
  message: string;
}

/** 23505 (unique medication_id + taken_on) means the dose is already marked today. */
export function markDoseError(error: DbErrorLike | null | undefined): MappedMarkError {
  switch (error?.code) {
    case "23505":
      return { kind: "already", message: MARK_ERROR_MESSAGES.already };
    case "42501": // RLS: not a member, or the course was deleted
    case "23503": // the medication no longer exists
    case "22P02": // malformed id
      return { kind: "forbidden", message: MARK_ERROR_MESSAGES.forbidden };
    default:
      return { kind: "failed", message: MARK_ERROR_MESSAGES.failed };
  }
}
