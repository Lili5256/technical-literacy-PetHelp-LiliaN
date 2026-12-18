// Course reads through the server Supabase client (user's session, RLS applies).
import { isCourseRole } from "@/lib/course-roles";
import { isNotFoundError } from "@/lib/courses/db-errors";
import { byTime } from "@/lib/courses/schedule";
import { isPetSex, isPetSpecies, type Course, type Medication } from "@/lib/courses/types";
import { createClient } from "@/lib/supabase/server";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface MedicationRow {
  id?: string;
  name: string;
  dose?: string;
  dose_time: string;
  kind?: string;
  note?: string | null;
}

interface PetRow {
  id: string;
  name: string;
  species: string;
  breed?: string | null;
  birth_date?: string | null;
  sex?: string | null;
}

interface CourseRow {
  id: string;
  title: string;
  pets: PetRow | PetRow[] | null;
  start_date: string;
  end_date: string;
  visit_date?: string | null;
  medications: MedicationRow[] | null;
}

export function toMedication(row: MedicationRow): Medication {
  return {
    id: row.id ?? "",
    name: row.name,
    dose: row.dose ?? "",
    doseTime: row.dose_time.slice(0, 5),
    kind: row.kind === "feeding" ? "feeding" : "medication",
    note: row.note?.trim() || null,
  };
}

/** One-to-one embeds may come back as an object or a one-element array. */
function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function toCourse(row: CourseRow, role: unknown): Course | null {
  const pet = one(row.pets);
  if (!isCourseRole(role) || !pet || !isPetSpecies(pet.species)) return null;
  return {
    id: row.id,
    title: row.title,
    petId: pet.id,
    petName: pet.name,
    petSpecies: pet.species,
    petBreed: pet.breed || null,
    petBirthDate: pet.birth_date ?? null,
    petSex: isPetSex(pet.sex) ? pet.sex : null,
    startDate: row.start_date,
    endDate: row.end_date,
    ...(row.visit_date !== undefined ? { visitDate: row.visit_date } : {}),
    role,
    medications: byTime((row.medications ?? []).map(toMedication)),
  };
}

export type ListResult = { ok: true; courses: Course[] } | { ok: false };

/** Courses where the user is a member, newest start first. */
export async function listMyCourses(userId: string): Promise<ListResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: false };
  const { data, error } = await supabase
    .from("course_members")
    .select("role, courses(id, title, pets(id, name, species, breed, birth_date, sex), start_date, end_date, visit_date, medications(name, dose_time))")
    .eq("user_id", userId);
  if (error || !data) return { ok: false };

  const courses = data
    .map((row) => {
      const course = one(row.courses as CourseRow | CourseRow[] | null);
      return course ? toCourse(course, row.role) : null;
    })
    .filter((c): c is Course => c !== null)
    .sort((a, b) => b.startDate.localeCompare(a.startDate) || a.title.localeCompare(b.title));
  return { ok: true, courses };
}

export type CourseResult = { status: "ok"; course: Course } | { status: "not_found" } | { status: "error" };

/** One course with medications and the user's role; a course of another user is "not_found" (RLS). */
export async function getCourse(id: string, userId: string): Promise<CourseResult> {
  if (!UUID_PATTERN.test(id)) return { status: "not_found" };
  const supabase = await createClient();
  if (!supabase) return { status: "error" };
  const { data, error } = await supabase
    .from("courses")
    .select(
      "id, title, pets(id, name, species, breed, birth_date, sex), start_date, end_date, medications(id, name, dose, dose_time, kind, note), course_members(role, user_id)",
    )
    .eq("id", id)
    .eq("course_members.user_id", userId)
    .maybeSingle();
  if (error) return isNotFoundError(error) ? { status: "not_found" } : { status: "error" };
  if (!data) return { status: "not_found" };

  const membership = one(data.course_members as { role: string }[] | null);
  const course = toCourse(data as CourseRow, membership?.role);
  return course ? { status: "ok", course } : { status: "not_found" };
}
