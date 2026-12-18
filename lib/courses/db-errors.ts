// Maps Supabase/Postgres errors of course operations to Russian messages.
// Raw database text (violates…, duplicate key…, PGRST…) is never returned.
import type { CourseFieldErrors } from "@/lib/courses/types";

export const COURSE_ERROR_MESSAGES = {
  saveFailed: "Не удалось сохранить курс. Проверьте соединение и попробуйте ещё раз",
  deleteFailed: "Не удалось удалить курс. Проверьте соединение и попробуйте ещё раз",
  notFoundOrForbidden: "Курс не найден или у вас нет прав его менять. Откройте его заново из «Мои курсы»",
  checkFields: "Проверьте поля формы и попробуйте ещё раз",
  badDateOrTime: "Проверьте даты и время приёма: значение не распознано",
  medicationsRequired: "Добавьте хотя бы один препарат",
  stagesRequired: "Добавьте хотя бы один этап лечения",
  petNotFound: "Питомец не найден или у вас нет прав. Выберите своего питомца",
  planItemNotFound: "Этап или препарат не найден. Откройте курс заново",
  stagedCourse: "Курс с этапами пока правится только через SQL: форма по макету появится позже",
} as const;

/** Check constraint name -> field and message (names from the schema migrations). */
const CONSTRAINTS: Record<string, { field: string; message: string }> = {
  pets_name_check: { field: "petName", message: "Кличка — от 1 до 40 символов" },
  pets_species_check: { field: "petSpecies", message: "Выберите вид питомца: кот, собака или другое" },
  courses_title_check: { field: "title", message: "Название курса — от 1 до 80 символов" },
  courses_dates_check: { field: "endDate", message: "Дата окончания не раньше даты начала" },
  medications_name_check: { field: "medications", message: "Название каждого препарата — от 1 до 80 символов" },
  medications_dose_check: { field: "medications", message: "Доза каждого препарата — от 1 до 80 символов" },
  medications_note_check: { field: "medications", message: "Заметка к препарату — не длиннее 200 символов" },
  course_stages_days_check: { field: "medications", message: "Дни этапа: начало от 1 и не позже конца" },
  course_stages_note_check: { field: "medications", message: "Заметка этапа — не длиннее 500 символов" },
};

/** Detail of PH005 / PH006 / PH007 comes from the function (days and numbers), never raw database text. */
function detailOf(error: DbErrorLike): string | null {
  const text = error.details?.trim();
  return text && /^[0-9–; и]+$/.test(text) ? text : null;
}

export interface DbErrorLike {
  code?: string;
  message?: string;
  details?: string | null;
}

export interface MappedCourseError {
  fieldErrors: CourseFieldErrors;
  formError: string | null;
}

function constraintOf(error: DbErrorLike): string | undefined {
  const text = `${error.message ?? ""} ${error.details ?? ""}`;
  return Object.keys(CONSTRAINTS).find((name) => text.includes(name));
}

/** Error of create_course / update_course / delete. */
export function courseSaveError(error: DbErrorLike | null | undefined): MappedCourseError {
  switch (error?.code) {
    case "23514": {
      const constraint = constraintOf(error);
      if (constraint) {
        const { field, message } = CONSTRAINTS[constraint];
        return { fieldErrors: { [field]: message }, formError: COURSE_ERROR_MESSAGES.checkFields };
      }
      return { fieldErrors: {}, formError: COURSE_ERROR_MESSAGES.checkFields };
    }
    case "22007":
    case "22008":
      return { fieldErrors: {}, formError: COURSE_ERROR_MESSAGES.badDateOrTime };
    case "PH001":
      return { fieldErrors: { medications: COURSE_ERROR_MESSAGES.medicationsRequired }, formError: null };
    case "PH002": {
      // details carries the medication name typed by the owner, not database text.
      const name = error.details?.trim();
      const message = name
        ? `Нельзя удалить препарат «${name}»: по нему уже есть отметки приёма. Верните его в список`
        : "Нельзя удалить препарат: по нему уже есть отметки приёма. Верните его в список";
      return { fieldErrors: { medications: message }, formError: null };
    }
    case "PH004":
      return { fieldErrors: { medications: COURSE_ERROR_MESSAGES.stagesRequired }, formError: null };
    case "PH005": {
      const days = detailOf(error);
      const message = days
        ? `Этапы пересекаются по дням: ${days}. Исправьте дни этапов`
        : "Этапы пересекаются по дням. Исправьте дни этапов";
      return { fieldErrors: { medications: message }, formError: null };
    }
    case "PH006": {
      // detail is "<from>–<to>; <course length>".
      const [stage, length] = (detailOf(error) ?? "").split(";").map((part) => part.trim());
      const message =
        stage && length
          ? `Этап «дни ${stage}» выходит за конец курса (${length} дн.). Исправьте дни этапа или даты курса`
          : "Этап выходит за конец курса. Исправьте дни этапа или даты курса";
      return { fieldErrors: { medications: message }, formError: null };
    }
    case "PH007": {
      const days = detailOf(error);
      const message = days
        ? `Нельзя удалить этап «дни ${days}»: по его препаратам уже есть отметки приёма. Верните этап`
        : "Нельзя удалить этап: по его препаратам уже есть отметки приёма. Верните этап";
      return { fieldErrors: { medications: message }, formError: null };
    }
    case "PH008":
      return { fieldErrors: { petName: COURSE_ERROR_MESSAGES.petNotFound }, formError: null };
    case "PH009":
      return { fieldErrors: {}, formError: COURSE_ERROR_MESSAGES.planItemNotFound };
    case "PH003":
    case "42501":
    case "PGRST116":
      return { fieldErrors: {}, formError: COURSE_ERROR_MESSAGES.notFoundOrForbidden };
    default:
      return { fieldErrors: {}, formError: COURSE_ERROR_MESSAGES.saveFailed };
  }
}

/** Error of deleting a course. */
export function courseDeleteError(error: DbErrorLike | null | undefined): string {
  if (error?.code === "42501" || error?.code === "PGRST116" || error?.code === "PH003") {
    return COURSE_ERROR_MESSAGES.notFoundOrForbidden;
  }
  return COURSE_ERROR_MESSAGES.deleteFailed;
}

/** Invalid uuid in a URL (22P02) means the course simply does not exist. */
export function isNotFoundError(error: DbErrorLike | null | undefined): boolean {
  return error?.code === "22P02" || error?.code === "PGRST116";
}
