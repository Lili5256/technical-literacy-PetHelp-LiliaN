// Course form validation shared by the client form and the Server Actions.
// The same limits are enforced by check constraints in the database.
import { isPetSpecies, type CourseFieldErrors, type CourseInput, type MedicationInput } from "@/lib/courses/types";

export const COURSE_MESSAGES = {
  petNameRequired: "Введите кличку",
  petNameTooLong: "Кличка — не длиннее 40 символов",
  petSpeciesRequired: "Выберите вид питомца",
  titleRequired: "Введите название курса",
  titleTooLong: "Название — не длиннее 80 символов",
  startDateRequired: "Укажите дату начала",
  endDateRequired: "Укажите дату окончания",
  endBeforeStart: "Дата окончания не раньше даты начала",
  medicationsRequired: "Добавьте хотя бы один препарат",
  medicationNameRequired: "Введите название препарата",
  medicationNameTooLong: "Название препарата — не длиннее 80 символов",
  doseRequired: "Введите дозу",
  doseTooLong: "Доза — не длиннее 80 символов",
  doseTimeRequired: "Укажите время приёма",
} as const;

export const LIMITS = { petName: 40, title: 80, medicationName: 80, dose: 80 } as const;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Length in characters, as char_length() in Postgres (not UTF-16 units). */
export function charLength(value: string): number {
  return Array.from(value).length;
}

function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Trims text fields; time "HH:MM:SS" from the browser or DB is cut to "HH:MM". */
export function normalizeCourse(input: CourseInput): CourseInput {
  return {
    petName: input.petName.trim(),
    petSpecies: input.petSpecies.trim(),
    title: input.title.trim(),
    startDate: input.startDate.trim(),
    endDate: input.endDate.trim(),
    medications: input.medications.map((m) => ({
      ...(m.id ? { id: m.id } : {}),
      name: m.name.trim(),
      dose: m.dose.trim(),
      doseTime: m.doseTime.trim().slice(0, 5),
    })),
  };
}

export function medicationField(index: number, field: keyof Omit<MedicationInput, "id">): string {
  return `medications.${index}.${field}`;
}

export function validateCourse(raw: CourseInput): CourseFieldErrors {
  const input = normalizeCourse(raw);
  const errors: CourseFieldErrors = {};

  if (!input.petName) errors.petName = COURSE_MESSAGES.petNameRequired;
  else if (charLength(input.petName) > LIMITS.petName) errors.petName = COURSE_MESSAGES.petNameTooLong;

  if (!isPetSpecies(input.petSpecies)) errors.petSpecies = COURSE_MESSAGES.petSpeciesRequired;

  if (!input.title) errors.title = COURSE_MESSAGES.titleRequired;
  else if (charLength(input.title) > LIMITS.title) errors.title = COURSE_MESSAGES.titleTooLong;

  const startOk = isValidDate(input.startDate);
  const endOk = isValidDate(input.endDate);
  if (!startOk) errors.startDate = COURSE_MESSAGES.startDateRequired;
  if (!endOk) errors.endDate = COURSE_MESSAGES.endDateRequired;
  // ISO dates compare correctly as strings.
  else if (startOk && input.endDate < input.startDate) errors.endDate = COURSE_MESSAGES.endBeforeStart;

  if (input.medications.length === 0) errors.medications = COURSE_MESSAGES.medicationsRequired;
  input.medications.forEach((m, i) => {
    if (!m.name) errors[medicationField(i, "name")] = COURSE_MESSAGES.medicationNameRequired;
    else if (charLength(m.name) > LIMITS.medicationName)
      errors[medicationField(i, "name")] = COURSE_MESSAGES.medicationNameTooLong;

    if (!m.dose) errors[medicationField(i, "dose")] = COURSE_MESSAGES.doseRequired;
    else if (charLength(m.dose) > LIMITS.dose) errors[medicationField(i, "dose")] = COURSE_MESSAGES.doseTooLong;

    if (!TIME_PATTERN.test(m.doseTime)) errors[medicationField(i, "doseTime")] = COURSE_MESSAGES.doseTimeRequired;
  });

  return errors;
}

export function hasCourseErrors(errors: CourseFieldErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/** Reads the course form (field names as rendered by components/course-form.tsx). */
export function courseInputFromFormData(formData: FormData): CourseInput {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  const indices = new Set<number>();
  for (const key of formData.keys()) {
    const match = /^medications\.(\d+)\./.exec(key);
    if (match) indices.add(Number(match[1]));
  }
  const medications = [...indices]
    .sort((a, b) => a - b)
    .map((i) => {
      const id = text(`medications.${i}.id`);
      return {
        ...(id ? { id } : {}),
        name: text(medicationField(i, "name")),
        dose: text(medicationField(i, "dose")),
        doseTime: text(medicationField(i, "doseTime")),
      };
    });
  return {
    petName: text("petName"),
    petSpecies: text("petSpecies"),
    title: text("title"),
    startDate: text("startDate"),
    endDate: text("endDate"),
    medications,
  };
}
