import { describe, expect, test } from "vitest";
import { courseProgress, fullDate, moscowNow, nextDoseLabel, progressLabel } from "@/lib/courses/schedule";

const meds = [
  { name: "Синулокс", doseTime: "21:00" },
  { name: "Синулокс", doseTime: "09:00" },
  { name: "Мелоксидил", doseTime: "14:00" },
];
// Moscow is UTC+3 all year.
const moscow = (date: string, time: string) => new Date(`${date}T${time}:00+03:00`);

describe("moscowNow", () => {
  test("uses Moscow day: 22:30 UTC is already the next day in Moscow", () => {
    expect(moscowNow(new Date(Date.UTC(2026, 11, 16, 22, 30)))).toEqual({ date: "2026-12-17", time: "01:30" });
  });
});

describe("courseProgress and progressLabel", () => {
  test("active course: day N of M (both ends included)", () => {
    expect(courseProgress("2026-12-16", "2026-12-25", "2026-12-16")).toEqual({ kind: "active", day: 1, total: 10 });
    expect(courseProgress("2026-12-16", "2026-12-25", "2026-12-25")).toEqual({ kind: "active", day: 10, total: 10 });
    expect(progressLabel(courseProgress("2026-12-16", "2026-12-25", "2026-12-17"), "2026-12-16")).toBe("День 2 из 10");
  });

  test("month boundary", () => {
    expect(courseProgress("2026-11-28", "2026-12-05", "2026-12-01")).toEqual({ kind: "active", day: 4, total: 8 });
  });

  test("not started and finished", () => {
    expect(progressLabel(courseProgress("2026-12-20", "2026-12-25", "2026-12-17"), "2026-12-20")).toBe("Начнётся 20.12");
    expect(progressLabel(courseProgress("2026-12-01", "2026-12-10", "2026-12-17"), "2026-12-01")).toBe("Курс завершён");
  });

  test("fullDate", () => {
    expect(fullDate("2026-12-07")).toBe("07.12.2026");
  });
});

describe("nextDoseLabel", () => {
  test("nearest dose later today (sorted by time)", () => {
    expect(nextDoseLabel(meds, "2026-12-16", "2026-12-25", moscow("2026-12-17", "12:00"))).toBe(
      "Следующий приём 14:00 · Мелоксидил",
    );
  });

  test("a dose due right now is still the next one", () => {
    expect(nextDoseLabel(meds, "2026-12-16", "2026-12-25", moscow("2026-12-17", "09:00"))).toBe(
      "Следующий приём 09:00 · Синулокс",
    );
  });

  test("after the last dose: first dose tomorrow", () => {
    expect(nextDoseLabel(meds, "2026-12-16", "2026-12-25", moscow("2026-12-17", "22:00"))).toBe(
      "Следующий приём завтра 09:00 · Синулокс",
    );
  });

  test("after the last dose of the last day: nothing", () => {
    expect(nextDoseLabel(meds, "2026-12-16", "2026-12-25", moscow("2026-12-25", "22:00"))).toBeNull();
  });

  test("course not started: first dose on the start day", () => {
    expect(nextDoseLabel(meds, "2026-12-20", "2026-12-25", moscow("2026-12-17", "12:00"))).toBe(
      "Первый приём 20.12 в 09:00 · Синулокс",
    );
  });

  test("finished course or no medications: nothing", () => {
    expect(nextDoseLabel(meds, "2026-12-01", "2026-12-10", moscow("2026-12-17", "12:00"))).toBeNull();
    expect(nextDoseLabel([], "2026-12-16", "2026-12-25", moscow("2026-12-17", "12:00"))).toBeNull();
  });
});
