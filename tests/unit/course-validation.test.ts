import { describe, expect, test } from "vitest";
import type { CourseInput } from "@/lib/courses/types";
import {
  COURSE_MESSAGES,
  courseInputFromFormData,
  hasCourseErrors,
  normalizeCourse,
  validateCourse,
} from "@/lib/courses/validate-course";

const valid: CourseInput = {
  petName: "Барсик",
  petSpecies: "cat",
  title: "Лечение Барсика",
  startDate: "2026-12-17",
  endDate: "2026-12-26",
  medications: [{ name: "Синулокс", dose: "250 мг", doseTime: "09:00" }],
};

const errorsOf = (patch: Partial<CourseInput>) => validateCourse({ ...valid, ...patch });
const med = (patch: Partial<CourseInput["medications"][number]>) =>
  errorsOf({ medications: [{ ...valid.medications[0], ...patch }] });

describe("validateCourse", () => {
  test("valid course has no errors", () => {
    expect(hasCourseErrors(validateCourse(valid))).toBe(false);
  });

  test("pet name: required (spaces count as empty), 1–40 characters", () => {
    expect(errorsOf({ petName: "" }).petName).toBe(COURSE_MESSAGES.petNameRequired);
    expect(errorsOf({ petName: "   " }).petName).toBe(COURSE_MESSAGES.petNameRequired);
    expect(errorsOf({ petName: "а".repeat(40) }).petName).toBeUndefined();
    expect(errorsOf({ petName: "а".repeat(41) }).petName).toBe(COURSE_MESSAGES.petNameTooLong);
  });

  test("pet name length counts characters, not UTF-16 units", () => {
    expect(errorsOf({ petName: "🐱".repeat(40) }).petName).toBeUndefined();
  });

  test("species: only cat, dog, other", () => {
    expect(errorsOf({ petSpecies: "" }).petSpecies).toBe(COURSE_MESSAGES.petSpeciesRequired);
    expect(errorsOf({ petSpecies: "hamster" }).petSpecies).toBe(COURSE_MESSAGES.petSpeciesRequired);
    for (const s of ["cat", "dog", "other"]) expect(errorsOf({ petSpecies: s }).petSpecies).toBeUndefined();
  });

  test("course title: required, 1–80 characters", () => {
    expect(errorsOf({ title: " " }).title).toBe(COURSE_MESSAGES.titleRequired);
    expect(errorsOf({ title: "т".repeat(80) }).title).toBeUndefined();
    expect(errorsOf({ title: "т".repeat(81) }).title).toBe(COURSE_MESSAGES.titleTooLong);
  });

  test("dates: both required and real dates", () => {
    expect(errorsOf({ startDate: "" }).startDate).toBe(COURSE_MESSAGES.startDateRequired);
    expect(errorsOf({ endDate: "" }).endDate).toBe(COURSE_MESSAGES.endDateRequired);
    expect(errorsOf({ startDate: "2026-02-30" }).startDate).toBe(COURSE_MESSAGES.startDateRequired);
    expect(errorsOf({ endDate: "17.12.2026" }).endDate).toBe(COURSE_MESSAGES.endDateRequired);
  });

  test("end date not before start date; the same day is allowed", () => {
    expect(errorsOf({ endDate: "2026-12-16" }).endDate).toBe(COURSE_MESSAGES.endBeforeStart);
    expect(errorsOf({ endDate: "2026-12-17" }).endDate).toBeUndefined();
  });

  test("at least one medication", () => {
    expect(errorsOf({ medications: [] }).medications).toBe(COURSE_MESSAGES.medicationsRequired);
  });

  test("medication name: required, 1–80 characters", () => {
    expect(med({ name: "" })["medications.0.name"]).toBe(COURSE_MESSAGES.medicationNameRequired);
    expect(med({ name: "п".repeat(81) })["medications.0.name"]).toBe(COURSE_MESSAGES.medicationNameTooLong);
    expect(med({ name: "п".repeat(80) })["medications.0.name"]).toBeUndefined();
  });

  test("dose: required, 1–80 characters", () => {
    expect(med({ dose: "  " })["medications.0.dose"]).toBe(COURSE_MESSAGES.doseRequired);
    expect(med({ dose: "д".repeat(81) })["medications.0.dose"]).toBe(COURSE_MESSAGES.doseTooLong);
  });

  test("dose time: required HH:MM; HH:MM:SS is accepted and cut", () => {
    expect(med({ doseTime: "" })["medications.0.doseTime"]).toBe(COURSE_MESSAGES.doseTimeRequired);
    expect(med({ doseTime: "25:00" })["medications.0.doseTime"]).toBe(COURSE_MESSAGES.doseTimeRequired);
    expect(med({ doseTime: "09:00:00" })["medications.0.doseTime"]).toBeUndefined();
  });

  test("errors point to the right medication row", () => {
    const errors = errorsOf({
      medications: [valid.medications[0], { name: "", dose: "1 мл", doseTime: "10:00" }],
    });
    expect(errors["medications.1.name"]).toBe(COURSE_MESSAGES.medicationNameRequired);
    expect(errors["medications.0.name"]).toBeUndefined();
  });
});

describe("normalizeCourse and courseInputFromFormData", () => {
  test("trims text and keeps medication ids", () => {
    const normalized = normalizeCourse({
      ...valid,
      petName: "  Барсик ",
      medications: [{ id: "m1", name: " Синулокс ", dose: " 1 мл ", doseTime: "09:00:00" }],
    });
    expect(normalized.petName).toBe("Барсик");
    expect(normalized.medications[0]).toEqual({ id: "m1", name: "Синулокс", dose: "1 мл", doseTime: "09:00" });
  });

  test("reads medications in row order from form fields", () => {
    const form = new FormData();
    form.set("petName", "Рони");
    form.set("petSpecies", "dog");
    form.set("title", "Лечение Рони");
    form.set("startDate", "2026-12-13");
    form.set("endDate", "2026-12-26");
    form.set("medications.1.name", "Второй");
    form.set("medications.1.dose", "2 мл");
    form.set("medications.1.doseTime", "20:00");
    form.set("medications.0.id", "m4");
    form.set("medications.0.name", "Трамадол");
    form.set("medications.0.dose", "50 мг");
    form.set("medications.0.doseTime", "19:00");
    const input = courseInputFromFormData(form);
    expect(input.medications).toEqual([
      { id: "m4", name: "Трамадол", dose: "50 мг", doseTime: "19:00" },
      { name: "Второй", dose: "2 мл", doseTime: "20:00" },
    ]);
    expect(hasCourseErrors(validateCourse(input))).toBe(false);
  });
});
