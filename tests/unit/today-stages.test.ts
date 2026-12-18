import { describe, expect, test } from "vitest";
import { MARK_ERROR_MESSAGES } from "@/lib/today/mark-errors";
import { markRefusal, medicationsForDay, planDay, stageCovers, type StageDays } from "@/lib/today/stages";

// Course of the seed: 10 days from 2026-12-17, stages 1–3 / 4–6 / 7–10.
const COURSE = { startDate: "2026-12-17", endDate: "2026-12-26" };
const S1: StageDays = { dayFrom: 1, dayTo: 3 };
const S2: StageDays = { dayFrom: 4, dayTo: 6 };
const S3: StageDays = { dayFrom: 7, dayTo: 10 };

const meds = [{ id: "omeprazole-1" }, { id: "tramadol-1" }, { id: "ademetionine-2" }, { id: "fortiflora-3" }, { id: "orphan" }];
const stageOf = new Map<string, StageDays>([
  ["omeprazole-1", S1],
  ["tramadol-1", S1],
  ["ademetionine-2", S2],
  ["fortiflora-3", S3],
]);

describe("planDay", () => {
  test("today's day of a running course; day 1 before it; the last day after it", () => {
    expect(planDay(COURSE.startDate, COURSE.endDate, "2026-12-18")).toBe(2);
    expect(planDay(COURSE.startDate, COURSE.endDate, "2026-12-01")).toBe(1);
    expect(planDay(COURSE.startDate, COURSE.endDate, "2027-01-05")).toBe(10);
  });
});

describe("medicationsForDay", () => {
  test("only medications of the stage covering the day; edges of stages included", () => {
    expect(medicationsForDay(meds, stageOf, 2).map((m) => m.id)).toEqual(["omeprazole-1", "tramadol-1"]);
    expect(medicationsForDay(meds, stageOf, 3).map((m) => m.id)).toEqual(["omeprazole-1", "tramadol-1"]);
    expect(medicationsForDay(meds, stageOf, 4).map((m) => m.id)).toEqual(["ademetionine-2"]);
    expect(medicationsForDay(meds, stageOf, 10).map((m) => m.id)).toEqual(["fortiflora-3"]);
  });

  test("a medication without a known stage and a day between stages show nothing", () => {
    expect(medicationsForDay(meds, stageOf, 11)).toEqual([]);
    expect(stageCovers(undefined, 1)).toBe(false);
    expect(stageCovers(null, 1)).toBe(false);
  });
});

describe("markRefusal", () => {
  test("a medication of today's stage can be marked", () => {
    expect(markRefusal(COURSE, S1, "2026-12-18")).toBeNull();
  });

  test("a medication of another stage is refused with a Russian message", () => {
    expect(markRefusal(COURSE, S2, "2026-12-18")).toBe("other_stage");
    expect(markRefusal(COURSE, S3, "2026-12-18")).toBe("other_stage");
    expect(markRefusal(COURSE, null, "2026-12-18")).toBe("other_stage");
    expect(MARK_ERROR_MESSAGES.otherStage).toBe("Этого приёма нет в плане на сегодня: он из другого этапа лечения");
  });

  test("outside the course period — «inactive», whatever the stage", () => {
    expect(markRefusal(COURSE, S1, "2026-12-16")).toBe("inactive");
    expect(markRefusal(COURSE, S3, "2026-12-27")).toBe("inactive");
  });
});
