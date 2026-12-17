// Reads of the "Today" screen through the server Supabase client (user's session, RLS applies).
import { getCourse, listMyCourses } from "@/lib/courses/queries";
import { moscowNow } from "@/lib/courses/schedule";
import type { Course } from "@/lib/courses/types";
import { createClient } from "@/lib/supabase/server";
import { toTodayDoses, type MarkRow, type TodayDose } from "@/lib/today/doses";

interface MarkDbRow {
  medication_id: string;
  taken_at: string;
  marked_by: string | null;
  profiles: { display_name: string | null } | { display_name: string | null }[] | null;
}

const MARK_COLUMNS = "medication_id, taken_at, marked_by, profiles(display_name)";

function toMarkRow(row: MarkDbRow): MarkRow {
  const profile = Array.isArray(row.profiles) ? (row.profiles[0] ?? null) : row.profiles;
  return {
    medicationId: row.medication_id,
    takenAt: row.taken_at,
    markedBy: row.marked_by,
    authorName: profile?.display_name ?? null,
  };
}

/** The default course: earliest start date, then title. */
export function pickDefaultCourse(courses: Pick<Course, "id" | "startDate" | "title">[]): string | undefined {
  return [...courses].sort((a, b) => a.startDate.localeCompare(b.startDate) || a.title.localeCompare(b.title))[0]?.id;
}

export type TodayResult =
  | { status: "ok"; course: Course; doses: TodayDose[] }
  | { status: "no_courses" }
  | { status: "not_found" }
  | { status: "error" };

/** Course of /today with today's marks (Moscow day, as taken_on in the database). */
export async function getTodayCourse(courseId: string | undefined, userId: string, now: Date): Promise<TodayResult> {
  let id = courseId;
  if (id === undefined) {
    const list = await listMyCourses(userId);
    if (!list.ok) return { status: "error" };
    id = pickDefaultCourse(list.courses);
    if (id === undefined) return { status: "no_courses" };
  }

  const result = await getCourse(id, userId);
  if (result.status !== "ok") return result;
  const { course } = result;
  if (course.medications.length === 0) return { status: "ok", course, doses: [] };

  const supabase = await createClient();
  if (!supabase) return { status: "error" };
  const { data, error } = await supabase
    .from("dose_marks")
    .select(MARK_COLUMNS)
    .in(
      "medication_id",
      course.medications.map((m) => m.id),
    )
    .eq("taken_on", moscowNow(now).date);
  if (error || !data) return { status: "error" };

  const marks = (data as unknown as MarkDbRow[]).map(toMarkRow);
  return { status: "ok", course, doses: toTodayDoses(course.medications, marks, userId) };
}

/** Today's mark of one medication, e.g. after a 23505 (someone marked it first). */
export async function getTodayMark(medicationId: string, now: Date): Promise<MarkRow | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("dose_marks")
    .select(MARK_COLUMNS)
    .eq("medication_id", medicationId)
    .eq("taken_on", moscowNow(now).date)
    .maybeSingle();
  if (error || !data) return null;
  return toMarkRow(data as unknown as MarkDbRow);
}
