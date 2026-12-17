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
    ["courses_pet_name_check", "courses", "petName", "Кличка — от 1 до 40 символов"],
    ["courses_title_check", "courses", "title", "Название курса — от 1 до 80 символов"],
    ["courses_pet_species_check", "courses", "petSpecies", "Выберите вид питомца: кот, собака или другое"],
    ["courses_dates_check", "courses", "endDate", "Дата окончания не раньше даты начала"],
    ["medications_name_check", "medications", "medications", "Название каждого препарата — от 1 до 80 символов"],
    ["medications_dose_check", "medications", "medications", "Доза каждого препарата — от 1 до 80 символов"],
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
