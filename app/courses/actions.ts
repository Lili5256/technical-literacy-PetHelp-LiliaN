"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { COURSE_ERROR_MESSAGES, courseDeleteError, courseSaveError } from "@/lib/courses/db-errors";
import type { CourseFormState, CourseInput } from "@/lib/courses/types";
import { courseInputFromFormData, hasCourseErrors, normalizeCourse, validateCourse } from "@/lib/courses/validate-course";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  // Clears the session cookies even if the network call fails.
  await supabase?.auth.signOut().catch(() => undefined);
  redirect("/login");
}

function rpcArgs(input: CourseInput) {
  return {
    p_pet_name: input.petName,
    p_pet_species: input.petSpecies,
    p_title: input.title,
    p_start_date: input.startDate,
    p_end_date: input.endDate,
    p_medications: input.medications.map((m) => ({
      ...(m.id ? { id: m.id } : {}),
      name: m.name,
      dose: m.dose,
      dose_time: m.doseTime,
    })),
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

export async function createCourse(_prev: CourseFormState, formData: FormData): Promise<CourseFormState> {
  const { input, failed } = checkInput(formData);
  if (failed) return failed;

  const supabase = await createClient();
  if (!supabase) return { values: input, fieldErrors: {}, formError: COURSE_ERROR_MESSAGES.saveFailed };

  // Course and medications are inserted in one transaction by the create_course function.
  let courseId: string | null = null;
  try {
    const { data, error } = await supabase.rpc("create_course", rpcArgs(input));
    if (error) return { values: input, ...courseSaveError(error) };
    courseId = typeof data === "string" ? data : null;
  } catch {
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
    const { error } = await supabase.rpc("update_course", { p_course_id: courseId, ...rpcArgs(input) });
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
