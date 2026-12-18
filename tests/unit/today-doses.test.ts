import { describe, expect, test } from "vitest";
import { barsik } from "./fixtures/courses";
import {
  cardState,
  currentDoseId,
  doseLine,
  doseTitles,
  markAuthorLabel,
  markLabel,
  parseMarkStatus,
  splitStack,
  toDoseMark,
  toTodayDoses,
  type DoseCardState,
  type MarkRow,
} from "@/lib/today/doses";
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

  test("toTodayDoses: sorted by time, loaded marks are «Уже принято» in Moscow time", () => {
    const doses = toTodayDoses(
      [...barsik.medications].reverse(),
      [mark("m1", "2026-12-17T06:04:00+00:00", HELPER, "Анна")],
      OWNER,
    );
    expect(doses.map((d) => d.time)).toEqual(["09:00", "14:00", "21:00"]);
    expect(doses[0].mark).toEqual({ status: "taken", time: "09:04", author: "Анна", already: true });
    expect(markLabel(doses[0].mark!)).toBe("Уже принято в 09:04 · Анна");
    expect(doses[1].mark).toBeNull();
    expect(currentDoseId(doses.map((d) => ({ ...d, taken: d.mark !== null })))).toBe("m2");
  });

  test("own fresh mark -> «Принято в ЧЧ:ММ · вы»; skipped -> «Пропущено» / «Уже пропущено»", () => {
    expect(markLabel({ status: "taken", time: "09:04", author: "вы", already: false })).toBe("Принято в 09:04 · вы");
    expect(markLabel({ status: "skipped", time: "09:04", author: "вы", already: false })).toBe("Пропущено в 09:04 · вы");
    expect(markLabel({ status: "skipped", time: "09:04", author: "Анна", already: true })).toBe(
      "Уже пропущено в 09:04 · Анна",
    );
  });

  test("status of a database mark: skipped stays skipped, anything else is taken", () => {
    const row = { takenAt: "2026-12-17T06:04:00+00:00", markedBy: HELPER, authorName: "Анна" };
    expect(toDoseMark({ ...row, status: "skipped" }, OWNER, true).status).toBe("skipped");
    expect(toDoseMark({ ...row, status: "taken" }, OWNER, true).status).toBe("taken");
    expect(toDoseMark(row, OWNER, true).status).toBe("taken");
    const doses = toTodayDoses(barsik.medications, [{ ...mark("m2", row.takenAt, HELPER, "Анна"), status: "skipped" }], OWNER);
    expect(doses.find((d) => d.id === "m2")?.mark?.status).toBe("skipped");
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

describe("parseMarkStatus: only taken and skipped are sent to the database", () => {
  test("valid and invalid values", () => {
    expect(parseMarkStatus("taken")).toBe("taken");
    expect(parseMarkStatus("skipped")).toBe("skipped");
    for (const v of ["", "TAKEN", "given", null, undefined, 1, ["taken"]]) expect(parseMarkStatus(v)).toBeNull();
  });
});

describe("cardState: which dose is Current", () => {
  const taken = { status: "taken" as const };
  const skipped = { status: "skipped" as const };
  const doses: { id: string; time: string; mark: { status: "taken" | "skipped" } | null }[] = [
    { id: "a", time: "07:00", mark: taken },
    { id: "b", time: "08:00", mark: null },
    { id: "c", time: "12:00", mark: null },
  ];
  const states = (list: typeof doses, kind: "past" | "today" | "future") => {
    const current = currentDoseId(list.map((d) => ({ ...d, taken: d.mark !== null })));
    return list.map((d) => cardState(d, kind, current));
  };

  test("today: the first unmarked dose by time is Current, later ones are Upcoming", () => {
    expect(states(doses, "today")).toEqual(["taken", "current", "upcoming"]);
  });

  test("today: after «Пропущено» Current moves to the next dose", () => {
    const after = doses.map((d) => (d.id === "b" ? { ...d, mark: skipped } : d));
    expect(states(after, "today")).toEqual(["taken", "skipped", "current"]);
  });

  test("today: Current is not the first in the list but the first unmarked by time", () => {
    const shuffled = [doses[2], doses[0], doses[1]];
    expect(states(shuffled, "today")).toEqual(["upcoming", "taken", "current"]);
  });

  test("past day: no Current, unmarked doses are missed", () => {
    expect(states(doses, "past")).toEqual(["taken", "missed", "missed"]);
  });

  test("future day: everything is Upcoming, no buttons", () => {
    expect(states([{ id: "x", time: "07:00", mark: null }], "future")).toEqual(["upcoming"]);
  });

  test("all marked today: no Current", () => {
    expect(states(doses.map((d) => ({ ...d, mark: taken })), "today")).toEqual(["taken", "taken", "taken"]);
  });
});

describe("splitStack", () => {
  const card = (id: string, time: string, state: DoseCardState) => ({ id, time, state });

  test("taken and skipped go to the stack by time, the rest keep their order by time", () => {
    const { stack, rest } = splitStack([
      card("t2", "12:00", "taken"),
      card("u", "22:00", "upcoming"),
      card("s", "08:00", "skipped"),
      card("c", "19:00", "current"),
      card("t1", "07:00", "taken"),
    ]);
    expect(stack.map((c) => c.id)).toEqual(["t1", "s", "t2"]);
    expect(rest.map((c) => c.id)).toEqual(["c", "u"]);
  });

  test("missed doses of a past day are not in the stack", () => {
    const { stack, rest } = splitStack([card("m", "07:00", "missed"), card("t", "08:00", "taken")]);
    expect(stack.map((c) => c.id)).toEqual(["t"]);
    expect(rest.map((c) => c.id)).toEqual(["m"]);
  });

  test("nothing marked: empty stack", () => {
    expect(splitStack([card("u", "07:00", "upcoming")]).stack).toEqual([]);
  });
});

describe("card titles and dose lines", () => {
  const food = "Royal Canin Gastrointestinal Low Fat";
  const meds = [
    { id: "f2", name: food, dose: "50 гр", doseTime: "12:00", kind: "feeding" as const },
    { id: "a", name: "Амоксициллин", dose: "250 мг перорально", doseTime: "08:00", kind: "medication" as const, note: "с едой" },
    { id: "f1", name: food, dose: "50 гр", doseTime: "08:00", kind: "feeding" as const },
    { id: "t", name: "Трамадол", dose: "1,5 мл подкожно", doseTime: "19:00" },
  ];

  test("feedings are «Кормление N» by time; medications keep their name", () => {
    const titles = doseTitles(meds);
    expect(titles.get("f1")).toBe("Кормление 1");
    expect(titles.get("f2")).toBe("Кормление 2");
    expect(titles.get("a")).toBe("Амоксициллин");
    expect(titles.get("t")).toBe("Трамадол");
  });

  test("dose line: dose, food name for a feeding, note", () => {
    expect(doseLine(meds[0])).toBe(`50 гр ${food}`);
    expect(doseLine(meds[1])).toBe("250 мг перорально с едой");
    expect(doseLine(meds[3])).toBe("1,5 мл подкожно");
  });
});
