// Reads of the "Today" screen through the server Supabase client (user's session, RLS applies).
import { getCourse, listMyCourses, toMedication, type MedicationRow } from "@/lib/courses/queries";
import { courseProgress, moscowNow } from "@/lib/courses/schedule";
import type { Course } from "@/lib/courses/types";
import { listMyPets, type Pet } from "@/lib/pets/queries";
import { createClient } from "@/lib/supabase/server";
import { dayKind, dayNav, resolveDate, type DayKind } from "@/lib/today/day";
import { toTodayDoses, type MarkRow, type TodayDose } from "@/lib/today/doses";
import type { CoursePlan } from "@/lib/today/plan";
import { medicationsForDay, planDay, type StageDays } from "@/lib/today/stages";

interface MarkDbRow {
  medication_id: string;
  status: string | null;
  taken_at: string;
  marked_by: string | null;
  profiles: { display_name: string | null } | { display_name: string | null }[] | null;
}

const MARK_COLUMNS = "medication_id, status, taken_at, marked_by, profiles(display_name)";

function toMarkRow(row: MarkDbRow): MarkRow {
  const profile = Array.isArray(row.profiles) ? (row.profiles[0] ?? null) : row.profiles;
  return {
    medicationId: row.medication_id,
    status: row.status,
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

export interface TodayData {
  /** Pets of the carousel (own and of shared courses). */
  pets: Pet[];
  selectedPetId: string | null;
  /** null — the selected pet (or the user) has no course. */
  course: Course | null;
  /** The shown day, "YYYY-MM-DD" (within the course). */
  date: string;
  nav: { prev: string | null; next: string | null };
  kind: DayKind;
  /** Doses of the stage that covers the shown day, with that day's marks. */
  doses: TodayDose[];
}

export type TodayResult = { status: "ok"; data: TodayData } | { status: "not_found" } | { status: "error" };

export interface TodayQuery {
  courseId?: string;
  petId?: string;
  date?: string;
}

/**
 * Data of /today. Course: ?course= if given; otherwise the default course (pickDefaultCourse) of the ?pet=
 * pet, or of all courses. The day is ?date= moved into the course (resolveDate); only medications of the
 * stage covering that course day are returned, with the marks of that day (Moscow day, as taken_on).
 */
export async function getTodayView(query: TodayQuery, userId: string, now: Date): Promise<TodayResult> {
  const today = moscowNow(now).date;
  const pets = await listMyPets();
  if (!pets) return { status: "error" };
  if (query.petId !== undefined && !pets.some((p) => p.id === query.petId)) return { status: "not_found" };

  let id = query.courseId;
  if (id === undefined) {
    const list = await listMyCourses(userId);
    if (!list.ok) return { status: "error" };
    const courses = query.petId === undefined ? list.courses : list.courses.filter((c) => c.petId === query.petId);
    id = pickDefaultCourse(courses, today);
  }

  const empty = (selectedPetId: string | null): TodayResult => ({
    status: "ok",
    data: { pets, selectedPetId, course: null, date: today, nav: { prev: null, next: null }, kind: "today", doses: [] },
  });
  if (id === undefined) return empty(query.petId ?? pets[0]?.id ?? null);

  const result = await getCourse(id, userId);
  if (result.status !== "ok") return result;
  const full = result.course;
  const date = resolveDate(query.date, full.startDate, full.endDate, today);
  const base = {
    pets,
    selectedPetId: full.petId,
    date,
    nav: dayNav(date, full.startDate, full.endDate),
    kind: dayKind(date, today),
  };
  if (full.medications.length === 0) return { status: "ok", data: { ...base, course: full, doses: [] } };

  const stages = await readStages(full.id);
  if (!stages) return { status: "error" };
  const day = planDay(full.startDate, full.endDate, date);
  const course: Course = { ...full, medications: medicationsForDay(full.medications, stages, day) };
  if (course.medications.length === 0) return { status: "ok", data: { ...base, course, doses: [] } };

  const supabase = await createClient();
  if (!supabase) return { status: "error" };
  const { data, error } = await supabase
    .from("dose_marks")
    .select(MARK_COLUMNS)
    .in(
      "medication_id",
      course.medications.map((m) => m.id),
    )
    .eq("taken_on", date);
  if (error || !data) return { status: "error" };

  const marks = (data as unknown as MarkDbRow[]).map(toMarkRow);
  return { status: "ok", data: { ...base, course, doses: toTodayDoses(course.medications, marks, userId) } };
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

interface PlanStageDbRow {
  id: string;
  day_from: number;
  day_to: number;
  note: string | null;
  medications: MedicationRow[] | null;
}

interface PlanCourseDbRow {
  plan_description: string | null;
  recommendations: string | null;
  warning_signs: string | null;
  follow_up: string | null;
  course_stages: PlanStageDbRow[] | null;
}

/**
 * Plan and recommendations of a course for the sheets of /today (read only while a sheet is open).
 * null — read error; a course the user cannot see is also null (the screen itself already returned 404).
 */
export async function getCoursePlan(courseId: string): Promise<CoursePlan | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("courses")
    .select(
      "plan_description, recommendations, warning_signs, follow_up, course_stages(id, day_from, day_to, note, medications!medications_stage_fk(id, name, dose, dose_time, kind, note))",
    )
    .eq("id", courseId)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as unknown as PlanCourseDbRow;
  const stages = (row.course_stages ?? [])
    .map((s) => ({
      id: s.id,
      dayFrom: s.day_from,
      dayTo: s.day_to,
      note: s.note?.trim() || null,
      medications: (s.medications ?? []).map(toMedication),
    }))
    .sort((a, b) => a.dayFrom - b.dayFrom);
  return {
    description: row.plan_description?.trim() || null,
    stages,
    recommendations: row.recommendations,
    warningSigns: row.warning_signs,
    followUp: row.follow_up,
  };
}
