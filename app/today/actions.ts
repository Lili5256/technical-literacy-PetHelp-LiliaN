"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { courseProgress, moscowNow } from "@/lib/courses/schedule";
import { createClient } from "@/lib/supabase/server";
import { toDoseMark, type MarkResult } from "@/lib/today/doses";
import { MARK_ERROR_MESSAGES, markDoseError } from "@/lib/today/mark-errors";
import { getTodayMark } from "@/lib/today/queries";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type CourseDates = { start_date: string; end_date: string };

/**
 * "Дал": inserts a dose mark. Only medication_id is sent — taken_on, taken_at and marked_by
 * come from the database defaults (the grant allows no other column, the policy checks them).
 * Marks are never updated or deleted here: a repeated mark is rejected by the unique constraint.
 */
export async function markDose(medicationId: string): Promise<MarkResult> {
  const forbidden: MarkResult = { status: "error", message: MARK_ERROR_MESSAGES.forbidden };
  const failed: MarkResult = { status: "error", message: MARK_ERROR_MESSAGES.failed };

  try {
    const user = await getCurrentUser();
    if (!user || !UUID_PATTERN.test(medicationId)) return forbidden;
    const supabase = await createClient();
    if (!supabase) return failed;
    const now = new Date();

    // The policy does not check course dates: refuse marks outside the course period here.
    const { data: medication, error: readError } = await supabase
      .from("medications")
      .select("id, courses(start_date, end_date)")
      .eq("id", medicationId)
      .maybeSingle();
    if (readError) return { status: "error", message: markDoseError(readError).message };
    const course = Array.isArray(medication?.courses)
      ? (medication.courses[0] as CourseDates | undefined)
      : (medication?.courses as CourseDates | null | undefined);
    if (!course) return forbidden;
    if (courseProgress(course.start_date, course.end_date, moscowNow(now).date).kind !== "active") {
      return { status: "error", message: MARK_ERROR_MESSAGES.inactive };
    }

    const { data, error } = await supabase
      .from("dose_marks")
      .insert({ medication_id: medicationId })
      .select("taken_at, marked_by")
      .single();

    if (error) {
      const mapped = markDoseError(error);
      if (mapped.kind !== "already") return { status: "error", message: mapped.message };
      // Someone (maybe another member) marked it first: show their mark instead of a button.
      const existing = await getTodayMark(medicationId, now);
      revalidatePath("/today");
      return {
        status: "already",
        mark: existing ? toDoseMark(existing, user.id, true) : null,
        message: mapped.message,
      };
    }

    revalidatePath("/today");
    return {
      status: "marked",
      mark: toDoseMark({ takenAt: data.taken_at, markedBy: data.marked_by, authorName: null }, user.id, false),
    };
  } catch {
    return failed;
  }
}
