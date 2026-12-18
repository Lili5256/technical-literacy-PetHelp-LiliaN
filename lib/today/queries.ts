// Reads of the "Today" screen through the server Supabase client (user's session, RLS applies).
import { getCourse, listMyCourses } from "@/lib/courses/queries";
import { courseProgress, moscowNow } from "@/lib/courses/schedule";
import type { Course } from "@/lib/courses/types";
import { createClient } from "@/lib/supabase/server";
import { toTodayDoses, type MarkRow, type TodayDose } from "@/lib/today/doses";
import { medicationsForDay, planDay, type StageDays } from "@/lib/today/stages";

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

type CourseDates = Pick<Course, "id" | "startDate" | "endDate" | "title">;

const byTitle = (a: CourseDates, b: CourseDates) => a.title.localeCompare(b.title);

/**
 * The default course of /today (Moscow day): a course running today (earliest start, then title);
 * otherwise the nearest upcoming one; otherwise the last finished one (latest end, then title).
 */
export function pickDefaultCourse(courses: CourseDates[], today: string): string | undefined {
  const kind = (c: CourseDates) => courseProgress(c.startDate, c.endDate, today).kind;
  const active = courses.filter((c) => kind(c) === "active");
  const upcoming = courses.filter((c) => kind(c) === "upcoming");
  const finished = courses.filter((c) => kind(c) === "finished");
  const pick =
    [...active].sort((a, b) => a.startDate.localeCompare(b.startDate) || byTitle(a, b))[0] ??
    [...upcoming].sort((a, b) => a.startDate.localeCompare(b.startDate) || byTitle(a, b))[0] ??
    [...finished].sort((a, b) => b.endDate.localeCompare(a.endDate) || byTitle(a, b))[0];
  return pick?.id;
}

interface StageDbRow {
  id: string;
  course_stages: { day_from: number; day_to: number } | { day_from: number; day_to: number }[] | null;
}

/** medication id -> days of its stage, or null on a read error. */
async function readStages(courseId: string): Promise<Map<string, StageDays> | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("medications")
    .select("id, course_stages!medications_stage_fk(day_from, day_to)")
    .eq("course_id", courseId);
  if (error || !data) return null;
  const map = new Map<string, StageDays>();
  for (const row of data as unknown as StageDbRow[]) {
    const stage = Array.isArray(row.course_stages) ? (row.course_stages[0] ?? null) : row.course_stages;
    if (stage) map.set(row.id, { dayFrom: stage.day_from, dayTo: stage.day_to });
  }
  return map;
}

export type TodayResult =
  | { status: "ok"; course: Course; doses: TodayDose[] }
  | { status: "no_courses" }
  | { status: "not_found" }
  | { status: "error" };

/**
 * Course of /today with today's marks (Moscow day, as taken_on in the database).
 * Only medications of the stage that covers the shown course day (planDay) are returned.
 */
export async function getTodayCourse(courseId: string | undefined, userId: string, now: Date): Promise<TodayResult> {
  const today = moscowNow(now).date;
  let id = courseId;
  if (id === undefined) {
    const list = await listMyCourses(userId);
    if (!list.ok) return { status: "error" };
    id = pickDefaultCourse(list.courses, today);
    if (id === undefined) return { status: "no_courses" };
  }

  const result = await getCourse(id, userId);
  if (result.status !== "ok") return result;
  if (result.course.medications.length === 0) return { status: "ok", course: result.course, doses: [] };

  const stages = await readStages(result.course.id);
  if (!stages) return { status: "error" };
  const day = planDay(result.course.startDate, result.course.endDate, today);
  const course: Course = { ...result.course, medications: medicationsForDay(result.course.medications, stages, day) };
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
    .eq("taken_on", today);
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
