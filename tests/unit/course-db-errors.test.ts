import { describe, expect, test } from "vitest";
import { COURSE_ERROR_MESSAGES, courseDeleteError, courseSaveError, isNotFoundError } from "@/lib/courses/db-errors";

const RAW = /violates|duplicate key|PGRST|constraint|relation|null value|syntax/i;

const check = (constraint: string, table = "courses") => ({
  code: "23514",
  message: `new row for relation "${table}" violates check constraint "${constraint}"`,
  details: "Failing row contains (...)",
});

function allText(result: ReturnType<typeof courseSaveError>): string {
  return [result.formError ?? "", ...Object.values(result.fieldErrors)].join(" ");
}

describe("courseSaveError: check constraints go to their fields", () => {
  test.each([
    ["pets_name_check", "pets", "petName", "Кличка — от 1 до 40 символов"],
    ["courses_title_check", "courses", "title", "Название курса — от 1 до 80 символов"],
    ["pets_species_check", "pets", "petSpecies", "Выберите вид питомца: кот, собака или другое"],
    ["courses_dates_check", "courses", "endDate", "Дата окончания не раньше даты начала"],
    ["medications_name_check", "medications", "medications", "Название каждого препарата — от 1 до 80 символов"],
    ["medications_dose_check", "medications", "medications", "Доза каждого препарата — от 1 до 80 символов"],
    ["medications_note_check", "medications", "medications", "Заметка к препарату — не длиннее 200 символов"],
    ["course_stages_days_check", "course_stages", "medications", "Дни этапа: начало от 1 и не позже конца"],
    ["course_stages_note_check", "course_stages", "medications", "Заметка этапа — не длиннее 500 символов"],
  ])("%s -> %s", (constraint, table, field, message) => {
    const result = courseSaveError(check(constraint, table));
    expect(result.fieldErrors[field]).toBe(message);
    expect(result.formError).toBe(COURSE_ERROR_MESSAGES.checkFields);
    expect(allText(result)).not.toMatch(RAW);
  });

  test("unknown check constraint -> generic «check fields»", () => {
    const result = courseSaveError(check("something_else_check"));
    expect(result.fieldErrors).toEqual({});
    expect(result.formError).toBe(COURSE_ERROR_MESSAGES.checkFields);
  });
});

describe("courseSaveError: other database errors", () => {
  test("PH001 (no medications) -> medications field", () => {
    expect(courseSaveError({ code: "PH001", message: "medications_required" }).fieldErrors.medications).toBe(
      COURSE_ERROR_MESSAGES.medicationsRequired,
    );
  });

  test("PH002 (medication has marks) -> medications field with its name", () => {
    const result = courseSaveError({ code: "PH002", message: "medication_has_marks", details: "Синулокс" });
    expect(result.fieldErrors.medications).toContain("«Синулокс»");
    expect(result.fieldErrors.medications).toContain("отметки приёма");
    expect(allText(result)).not.toContain("medication_has_marks");
  });

  test("PH004 (no stages) -> medications field", () => {
    const result = courseSaveError({ code: "PH004", message: "stages_required" });
    expect(result.fieldErrors.medications).toBe(COURSE_ERROR_MESSAGES.stagesRequired);
    expect(allText(result)).not.toContain("stages_required");
  });

  test("PH005 (stages overlap) -> days from detail", () => {
    const result = courseSaveError({ code: "PH005", message: "stages_overlap", details: "1–3 и 3–5" });
    expect(result.fieldErrors.medications).toBe("Этапы пересекаются по дням: 1–3 и 3–5. Исправьте дни этапов");
    expect(allText(result)).not.toContain("stages_overlap");
  });

  test("PH006 (stage after the course end) -> stage days and course length", () => {
    const result = courseSaveError({ code: "PH006", message: "stage_out_of_range", details: "8–12; 10" });
    expect(result.fieldErrors.medications).toBe(
      "Этап «дни 8–12» выходит за конец курса (10 дн.). Исправьте дни этапа или даты курса",
    );
  });

  test("PH007 (removed stage has marks) -> stage days", () => {
    const result = courseSaveError({ code: "PH007", message: "stage_has_marks", details: "1–3" });
    expect(result.fieldErrors.medications).toBe(
      "Нельзя удалить этап «дни 1–3»: по его препаратам уже есть отметки приёма. Верните этап",
    );
  });

  test.each(["PH005", "PH006", "PH007"])("%s without detail or with raw text -> message without detail", (code) => {
    for (const details of [null, 'Key (course_id)=(x) violates constraint "y"']) {
      const result = courseSaveError({ code, message: "raw", details });
      expect(result.fieldErrors.medications).toMatch(/^(Этапы пересекаются по дням\.|Этап выходит|Нельзя удалить этап:)/);
      expect(allText(result)).not.toMatch(RAW);
    }
  });

  test("PH008 (pet not found or not own) -> pet name field", () => {
    const result = courseSaveError({ code: "PH008", message: "pet_not_found" });
    expect(result.fieldErrors.petName).toBe(COURSE_ERROR_MESSAGES.petNotFound);
    expect(allText(result)).not.toContain("pet_not_found");
  });

  test("PH009 (stage or medication of another course) -> reopen the course", () => {
    const result = courseSaveError({ code: "PH009", message: "plan_item_not_found" });
    expect(result.formError).toBe(COURSE_ERROR_MESSAGES.planItemNotFound);
    expect(result.fieldErrors).toEqual({});
  });

  test.each(["PH003", "42501", "PGRST116"])("%s -> not found or no rights", (code) => {
    const result = courseSaveError({ code, message: "raw PGRST text: permission denied for table courses" });
    expect(result.formError).toBe(COURSE_ERROR_MESSAGES.notFoundOrForbidden);
    expect(allText(result)).not.toMatch(RAW);
  });

  test.each(["22007", "22008"])("%s (bad date/time) -> readable message", (code) => {
    expect(courseSaveError({ code, message: 'invalid input syntax for type date: "x"' }).formError).toBe(
      COURSE_ERROR_MESSAGES.badDateOrTime,
    );
  });

  test("duplicate key, network and unknown errors -> «Не удалось сохранить курс…»", () => {
    for (const error of [
      { code: "23505", message: 'duplicate key value violates unique constraint "x"' },
      { code: "", message: "TypeError: fetch failed" },
      { message: "Failed to fetch" },
      null,
    ]) {
      const result = courseSaveError(error);
      expect(result.formError).toBe("Не удалось сохранить курс. Проверьте соединение и попробуйте ещё раз");
      expect(allText(result)).not.toMatch(RAW);
    }
  });
});

describe("courseDeleteError and isNotFoundError", () => {
  test("delete errors are Russian with a hint", () => {
    expect(courseDeleteError({ code: "42501" })).toBe(COURSE_ERROR_MESSAGES.notFoundOrForbidden);
    expect(courseDeleteError({ code: "08006", message: "connection failure" })).toBe(
      "Не удалось удалить курс. Проверьте соединение и попробуйте ещё раз",
    );
  });

  test("malformed uuid (22P02) and no rows (PGRST116) mean «not found»", () => {
    expect(isNotFoundError({ code: "22P02" })).toBe(true);
    expect(isNotFoundError({ code: "PGRST116" })).toBe(true);
    expect(isNotFoundError({ code: "08006" })).toBe(false);
  });
});
