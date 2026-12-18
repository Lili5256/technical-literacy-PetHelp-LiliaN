import { describe, expect, test } from "vitest";
import { barsik } from "./fixtures/courses";
import { currentDoseId, markAuthorLabel, markLabel, toTodayDoses, type MarkRow } from "@/lib/today/doses";
import { pickDefaultCourse } from "@/lib/today/queries";

const OWNER = "owner-id";
const HELPER = "helper-id";
const mark = (medicationId: string, takenAt: string, markedBy: string | null, authorName: string | null): MarkRow => ({
  medicationId,
  takenAt,
  markedBy,
  authorName,
});
const dose = (id: string, time: string, taken: boolean) => ({ id, time, taken });

describe("currentDoseId: nearest dose not given yet", () => {
  test("nothing given -> the earliest by time, whatever the input order", () => {
    expect(currentDoseId([dose("c", "21:00", false), dose("a", "09:00", false), dose("b", "14:00", false)])).toBe("a");
  });

  test("first one given -> the next one", () => {
    expect(currentDoseId([dose("a", "09:00", true), dose("b", "14:00", false), dose("c", "21:00", false)])).toBe("b");
  });

  test("a later dose given out of order -> still the earliest free one", () => {
    expect(currentDoseId([dose("a", "09:00", false), dose("b", "14:00", true)])).toBe("a");
  });

  test("all given or no doses -> none", () => {
    expect(currentDoseId([dose("a", "09:00", true), dose("b", "14:00", true)])).toBeUndefined();
    expect(currentDoseId([])).toBeUndefined();
  });
});

describe("marks: «Уже дано» and who marked", () => {
  test("author: «вы», helper's name, or «участник курса»", () => {
    expect(markAuthorLabel(OWNER, "Анна", OWNER)).toBe("вы");
    expect(markAuthorLabel(HELPER, "Анна", OWNER)).toBe("Анна");
    expect(markAuthorLabel(HELPER, "  ", OWNER)).toBe("участник курса");
    expect(markAuthorLabel(HELPER, null, OWNER)).toBe("участник курса");
    expect(markAuthorLabel(null, null, OWNER)).toBe("участник курса");
  });

  test("toTodayDoses: sorted by time, loaded marks are «Уже дано» in Moscow time", () => {
    const doses = toTodayDoses(
      [...barsik.medications].reverse(),
      [mark("m1", "2026-12-17T06:04:00+00:00", HELPER, "Анна")],
      OWNER,
    );
    expect(doses.map((d) => d.time)).toEqual(["09:00", "14:00", "21:00"]);
    expect(doses[0].mark).toEqual({ time: "09:04", author: "Анна", already: true });
    expect(markLabel(doses[0].mark!)).toBe("Уже дано в 09:04 · Анна");
    expect(doses[1].mark).toBeNull();
    expect(currentDoseId(doses.map((d) => ({ ...d, taken: d.mark !== null })))).toBe("m2");
  });

  test("own fresh mark -> «Дано в ЧЧ:ММ · вы»", () => {
    expect(markLabel({ time: "09:04", author: "вы", already: false })).toBe("Дано в 09:04 · вы");
  });
});

describe("pickDefaultCourse", () => {
  const TODAY = "2026-12-18";
  const c = (id: string, startDate: string, endDate: string, title = "Курс") => ({ id, startDate, endDate, title });

  test("a course running today wins over upcoming and finished ones", () => {
    expect(
      pickDefaultCourse(
        [
          c("past", "2025-06-15", "2025-06-15"),
          c("soon", "2026-12-19", "2026-12-28"),
          c("now", "2026-12-17", "2026-12-26"),
        ],
        TODAY,
      ),
    ).toBe("now");
  });

  test("several running courses: earliest start, then title", () => {
    expect(
      pickDefaultCourse(
        [c("late", "2026-12-18", "2026-12-20", "А"), c("b", "2026-12-10", "2026-12-20", "Б"), c("a", "2026-12-10", "2026-12-20", "А")],
        TODAY,
      ),
    ).toBe("a");
  });

  test("none running: the nearest upcoming one", () => {
    expect(
      pickDefaultCourse([c("past", "2026-12-01", "2026-12-10"), c("far", "2027-01-10", "2027-01-20"), c("near", "2026-12-20", "2026-12-30")], TODAY),
    ).toBe("near");
  });

  test("only finished: the last one to end; none without courses", () => {
    expect(
      pickDefaultCourse([c("old", "2023-05-24", "2023-05-24"), c("last", "2026-12-01", "2026-12-17"), c("mid", "2025-09-28", "2025-09-28")], TODAY),
    ).toBe("last");
    expect(pickDefaultCourse([], TODAY)).toBeUndefined();
  });
});
