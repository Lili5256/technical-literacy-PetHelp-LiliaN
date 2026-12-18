"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { moscowNow } from "@/lib/courses/schedule";
import { createClient } from "@/lib/supabase/server";
import { parseMarkStatus, toDoseMark, type MarkResult } from "@/lib/today/doses";
import { MARK_ERROR_MESSAGES, markDoseError } from "@/lib/today/mark-errors";
import { getTodayMark } from "@/lib/today/queries";
import { markRefusal } from "@/lib/today/stages";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type CourseDates = { start_date: string; end_date: string };
type StageDays = { day_from: number; day_to: number };

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

/**
 * «Принято» / «Пропущено»: inserts a dose mark with status taken or skipped. Only medication_id and status
 * are sent — taken_on, taken_at and marked_by come from the database defaults (the grant allows no other
 * column, the policy checks them). Marks are never updated or deleted here: a repeated mark is rejected
 * by the unique constraint.
 */
export async function markDose(medicationId: string, statusValue: string): Promise<MarkResult> {
  const forbidden: MarkResult = { status: "error", message: MARK_ERROR_MESSAGES.forbidden };
  const failed: MarkResult = { status: "error", message: MARK_ERROR_MESSAGES.failed };

  try {
    const status = parseMarkStatus(statusValue);
    if (!status) return failed;
    const user = await getCurrentUser();
    if (!user || !UUID_PATTERN.test(medicationId)) return forbidden;
    const supabase = await createClient();
    if (!supabase) return failed;
    const now = new Date();

    // The policy checks neither course dates nor stages: refuse marks outside the course period
    // and marks of a medication whose stage does not cover today's course day here.
    const { data: medication, error: readError } = await supabase
      .from("medications")
      .select("id, courses(start_date, end_date), course_stages!medications_stage_fk(day_from, day_to)")
      .eq("id", medicationId)
      .maybeSingle();
    if (readError) return { status: "error", message: markDoseError(readError).message };
    const course = one(medication?.courses as CourseDates | CourseDates[] | null | undefined);
    if (!course) return forbidden;
    const stage = one(medication?.course_stages as StageDays | StageDays[] | null | undefined);
    const refusal = markRefusal(
      { startDate: course.start_date, endDate: course.end_date },
      stage ? { dayFrom: stage.day_from, dayTo: stage.day_to } : null,
      moscowNow(now).date,
    );
    if (refusal === "inactive") return { status: "error", message: MARK_ERROR_MESSAGES.inactive };
    if (refusal === "other_stage") return { status: "error", message: MARK_ERROR_MESSAGES.otherStage };

    const { data, error } = await supabase
      .from("dose_marks")
      .insert({ medication_id: medicationId, status })
      .select("status, taken_at, marked_by")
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
      mark: toDoseMark(
        { status: data.status, takenAt: data.taken_at, markedBy: data.marked_by, authorName: null },
        user.id,
        false,
      ),
    };
  } catch {
    return failed;
  }
}
