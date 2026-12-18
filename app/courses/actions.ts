"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { COURSE_ERROR_MESSAGES, courseDeleteError, courseSaveError } from "@/lib/courses/db-errors";
import { courseProgress } from "@/lib/courses/schedule";
import type { CourseFormState, CourseInput } from "@/lib/courses/types";
import { courseInputFromFormData, hasCourseErrors, normalizeCourse, validateCourse } from "@/lib/courses/validate-course";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  // Clears the session cookies even if the network call fails.
  await supabase?.auth.signOut().catch(() => undefined);
  redirect("/login");
}

/** Optional fields of a course that the current form does not show; kept as they are on update. */
interface CourseExtras {
  p_visit_date: string | null;
  p_doctor_name: string | null;
  p_clinic_name: string | null;
  p_visit_notes: string | null;
  p_plan_description: string | null;
  p_recommendations: string | null;
  p_warning_signs: string | null;
  p_follow_up: string | null;
}

/** kind and note of a medication are not in the current form; kept as they are on update. */
interface MedicationExtras {
  kind: string;
  note: string | null;
}

/**
 * Arguments of create_course / update_course. The current form has no stages:
 * one stage covers the whole course (day 1 to its last day).
 */
function rpcArgs(
  input: CourseInput,
  petId: string,
  stageId?: string,
  medicationExtras: ReadonlyMap<string, MedicationExtras> = new Map(),
) {
  return {
    p_pet_id: petId,
    p_title: input.title,
    p_start_date: input.startDate,
    p_end_date: input.endDate,
    p_stages: [
      {
        ...(stageId ? { id: stageId } : {}),
        day_from: 1,
        day_to: courseProgress(input.startDate, input.endDate, input.startDate).total,
        medications: input.medications.map((m) => {
          const extras = m.id ? medicationExtras.get(m.id) : undefined;
          return {
            ...(m.id ? { id: m.id } : {}),
            name: m.name,
            dose: m.dose,
            dose_time: m.doseTime,
            kind: extras?.kind ?? "medication",
            note: extras?.note ?? null,
          };
        }),
      },
    ],
  };
}

/** Validates the form again on the server; returns a state with errors or null when valid. */
function checkInput(formData: FormData): { input: CourseInput; failed: CourseFormState | null } {
  const input = normalizeCourse(courseInputFromFormData(formData));
  const fieldErrors = validateCourse(input);
  return {
    input,
    failed: hasCourseErrors(fieldErrors) ? { values: input, fieldErrors, formError: null } : null,
  };
}

const EXTRA_COLUMNS =
  "visit_date, doctor_name, clinic_name, visit_notes, plan_description, recommendations, warning_signs, follow_up";

interface CurrentCourseRow {
  pet_id: string;
  visit_date: string | null;
  doctor_name: string | null;
  clinic_name: string | null;
  visit_notes: string | null;
  plan_description: string | null;
  recommendations: string | null;
  warning_signs: string | null;
  follow_up: string | null;
  course_stages: { id: string }[];
  medications: { id: string; kind: string; note: string | null }[];
}

function extrasOf(row: CurrentCourseRow): CourseExtras {
  return {
    p_visit_date: row.visit_date,
    p_doctor_name: row.doctor_name,
    p_clinic_name: row.clinic_name,
    p_visit_notes: row.visit_notes,
    p_plan_description: row.plan_description,
    p_recommendations: row.recommendations,
    p_warning_signs: row.warning_signs,
    p_follow_up: row.follow_up,
  };
}

type ServerClient = NonNullable<Awaited<ReturnType<typeof createClient>>>;

/** Best effort: a pet left without courses is not shown on the current screens. */
async function removePet(supabase: ServerClient, petId: string): Promise<void> {
  await Promise.resolve(supabase.from("pets").delete().eq("id", petId)).catch(() => undefined);
}

export async function createCourse(_prev: CourseFormState, formData: FormData): Promise<CourseFormState> {
  const { input, failed } = checkInput(formData);
  if (failed) return failed;

  const supabase = await createClient();
  if (!supabase) return { values: input, fieldErrors: {}, formError: COURSE_ERROR_MESSAGES.saveFailed };

  // The form creates a new pet for every course. create_course takes a pet id, so the pet is
  // inserted first; if the course fails, the pet (it has no courses yet) is removed again.
  let petId: string | null = null;
  let courseId: string | null = null;
  try {
    const pet = await supabase
      .from("pets")
      .insert({ name: input.petName, species: input.petSpecies })
      .select("id")
      .single();
    if (pet.error) return { values: input, ...courseSaveError(pet.error) };
    petId = pet.data.id as string;

    // Course, stage and medications are inserted in one transaction by the create_course function.
    const { data, error } = await supabase.rpc("create_course", rpcArgs(input, petId));
    if (error) {
      await removePet(supabase, petId);
      return { values: input, ...courseSaveError(error) };
    }
    courseId = typeof data === "string" ? data : null;
  } catch {
    if (petId) await removePet(supabase, petId);
    return { values: input, fieldErrors: {}, formError: COURSE_ERROR_MESSAGES.saveFailed };
  }
  if (!courseId) return { values: input, fieldErrors: {}, formError: COURSE_ERROR_MESSAGES.saveFailed };

  revalidatePath("/courses");
  redirect(`/courses/${courseId}`);
}

export async function updateCourse(
  courseId: string,
  _prev: CourseFormState,
  formData: FormData,
): Promise<CourseFormState> {
  const { input, failed } = checkInput(formData);
  if (failed) return failed;

  const supabase = await createClient();
  if (!supabase) return { values: input, fieldErrors: {}, formError: COURSE_ERROR_MESSAGES.saveFailed };

  try {
    // Fields the form does not show are sent back unchanged.
    const current = await supabase
      .from("courses")
      .select(`pet_id, ${EXTRA_COLUMNS}, course_stages(id), medications(id, kind, note)`)
      .eq("id", courseId)
      .maybeSingle();
    if (current.error) return { values: input, ...courseSaveError(current.error) };
    if (!current.data) return { values: input, fieldErrors: {}, formError: COURSE_ERROR_MESSAGES.notFoundOrForbidden };
    const row = current.data as unknown as CurrentCourseRow;

    // The current form has one stage per course; staged courses wait for the design's course sheet.
    if (row.course_stages.length !== 1) {
      return { values: input, fieldErrors: {}, formError: COURSE_ERROR_MESSAGES.stagedCourse };
    }

    // Not atomic with update_course: if it fails, the pet already has the new name and species.
    // Harmless for a pet with one course; the design's course sheet will do both in one step.
    const pet = await supabase
      .from("pets")
      .update({ name: input.petName, species: input.petSpecies })
      .eq("id", row.pet_id)
      .select("id");
    if (pet.error) return { values: input, ...courseSaveError(pet.error) };
    if (!pet.data || pet.data.length === 0) {
      return { values: input, fieldErrors: {}, formError: COURSE_ERROR_MESSAGES.notFoundOrForbidden };
    }

    const medicationExtras = new Map(row.medications.map((m) => [m.id, { kind: m.kind, note: m.note }]));
    const { error } = await supabase.rpc("update_course", {
      p_course_id: courseId,
      ...rpcArgs(input, row.pet_id, row.course_stages[0].id, medicationExtras),
      ...extrasOf(row),
    });
    if (error) return { values: input, ...courseSaveError(error) };
  } catch {
    return { values: input, fieldErrors: {}, formError: COURSE_ERROR_MESSAGES.saveFailed };
  }

  revalidatePath("/courses");
  revalidatePath(`/courses/${courseId}`);
  redirect(`/courses/${courseId}`);
}

export interface DeleteState {
  error: string | null;
}

export async function deleteCourse(courseId: string, _prev: DeleteState): Promise<DeleteState> {
  const supabase = await createClient();
  if (!supabase) return { error: COURSE_ERROR_MESSAGES.deleteFailed };

  try {
    // RLS lets only the owner delete; zero deleted rows means "not found or not allowed".
    const { data, error } = await supabase.from("courses").delete().eq("id", courseId).select("id");
    if (error) return { error: courseDeleteError(error) };
    if (!data || data.length === 0) return { error: COURSE_ERROR_MESSAGES.notFoundOrForbidden };
  } catch {
    return { error: COURSE_ERROR_MESSAGES.deleteFailed };
  }

  revalidatePath("/courses");
  redirect("/courses");
}
