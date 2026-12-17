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
  test("earliest start date, then title; none without courses", () => {
    expect(
      pickDefaultCourse([
        { id: "late", startDate: "2026-12-16", title: "А" },
        { id: "b", startDate: "2026-12-13", title: "Б" },
        { id: "a", startDate: "2026-12-13", title: "А" },
      ]),
    ).toBe("a");
    expect(pickDefaultCourse([])).toBeUndefined();
  });
});
