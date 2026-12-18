import { describe, expect, test } from "vitest";
import type { Medication } from "@/lib/courses/types";
import { DEMO_PLAN } from "@/lib/today/demo";
import { planLines, recommendationBlocks, stageTitle, stageTone, timesPerDay } from "@/lib/today/plan";

const med = (name: string, dose: string, doseTime: string, extra: Partial<Medication> = {}): Medication => ({
  id: `${name}-${doseTime}`,
  name,
  dose,
  doseTime,
  kind: "medication",
  note: null,
  ...extra,
});

describe("timesPerDay", () => {
  test.each([
    [1, "1 раз в сутки"],
    [2, "2 раза в сутки"],
    [4, "4 раза в сутки"],
    [5, "5 раз в сутки"],
    [6, "6 раз в сутки"],
    [11, "11 раз в сутки"],
    [12, "12 раз в сутки"],
    [14, "14 раз в сутки"],
    [21, "21 раз в сутки"],
    [22, "22 раза в сутки"],
  ])("%i → %s", (count, label) => {
    expect(timesPerDay(count)).toBe(label);
  });
});

describe("planLines", () => {
  test("same name, dose and kind → one line «N раз в сутки», note in brackets, medications by the first dose", () => {
    const lines = planLines([
      med("Трамадол", "1,5 мл подкожно", "19:00", { note: "с интервалом 12 часов" }),
      med("Маропитант", "4,2 мл подкожно", "07:30"),
      med("Трамадол", "1,5 мл подкожно", "07:00", { note: "с интервалом 12 часов" }),
    ]);
    expect(lines).toEqual(["Трамадол 1,5 мл подкожно 2 раза в сутки (с интервалом 12 часов)", "Маропитант 4,2 мл подкожно 1 раз в сутки"]);
  });

  test("a different dose or kind makes another line; feeding first, as in the frame", () => {
    const lines = planLines([
      med("Омепразол", "20 мг", "07:00"),
      med("Омепразол", "40 мг", "19:00"),
      med("Омепразол", "20 мг", "20:00", { kind: "feeding" }),
    ]);
    expect(lines).toEqual([
      "Дробное кормление Омепразол 20 мг 1 раз в сутки",
      "Омепразол 20 мг 1 раз в сутки",
      "Омепразол 40 мг 1 раз в сутки",
    ]);
  });

  test("feeding: «Дробное кормление <name> <dose> N раз в сутки»", () => {
    const food = (time: string) => med("Royal Canin Gastrointestinal Low Fat", "50 гр", time, { kind: "feeding" });
    expect(planLines([food("08:00"), food("12:00"), food("16:00")])).toEqual([
      "Дробное кормление Royal Canin Gastrointestinal Low Fat 50 гр 3 раза в сутки",
    ]);
  });

  test("no medications — no lines", () => {
    expect(planLines([])).toEqual([]);
  });

  test("Рони, days 1–3: twelve doses → five lines, one feeding line «6 раз в сутки»", () => {
    const lines = planLines(DEMO_PLAN.stages[0].medications);
    expect(lines).toEqual([
      "Дробное кормление Royal Canin Gastrointestinal Low Fat 50 гр 6 раз в сутки",
      "Омепразол 1 таблетка 20 мг 1 раз в сутки",
      "Трамадол 1,5 мл подкожно 2 раза в сутки (с интервалом 12 часов)",
      "Маропитант 4,2 мл подкожно 1 раз в сутки",
      "Амоксициллин 250 мг перорально 2 раза в сутки (с едой)",
    ]);
    expect(lines.filter((l) => l.startsWith("Дробное кормление"))).toHaveLength(1);
  });

  test("Рони, days 4–6 and 7–10", () => {
    expect(planLines(DEMO_PLAN.stages[1].medications)).toEqual([
      "Дробное кормление Royal Canin Gastrointestinal Low Fat 100 гр 5 раз в сутки",
      "Адеметионин 400 мг перорально 1 раз в сутки (натощак)",
      "Омепразол 1 таблетка 20 мг 1 раз в сутки",
      "Амоксициллин 250 мг перорально 2 раза в сутки (с едой)",
    ]);
    expect(planLines(DEMO_PLAN.stages[2].medications)).toEqual([
      "Дробное кормление Royal Canin Gastrointestinal Low Fat 150 гр 3 раза в сутки",
      "Адеметионин 400 мг перорально 1 раз в сутки (натощак)",
      "Омепразол 1 таблетка 20 мг 1 раз в сутки",
      "FortiFlora 1 пакетик 1 раз в сутки (в корм)",
    ]);
  });
});

describe("stageTitle: dates from the course start (day 1 = start date)", () => {
  test("stages of the frame: course from 9 December", () => {
    expect(stageTitle({ dayFrom: 1, dayTo: 3 }, "2026-12-09")).toBe("1-3 день (9-11 декабря)");
    expect(stageTitle({ dayFrom: 4, dayTo: 6 }, "2026-12-09")).toBe("4-6 день (12-14 декабря)");
    expect(stageTitle({ dayFrom: 7, dayTo: 10 }, "2026-12-09")).toBe("7-10 день (15-18 декабря)");
  });

  test("one-day stage", () => {
    expect(stageTitle({ dayFrom: 4, dayTo: 4 }, "2026-12-09")).toBe("4 день (12 декабря)");
  });

  test("across months and years", () => {
    expect(stageTitle({ dayFrom: 1, dayTo: 3 }, "2026-11-30")).toBe("1-3 день (30 ноября – 2 декабря)");
    expect(stageTitle({ dayFrom: 2, dayTo: 4 }, "2026-12-30")).toBe("2-4 день (31 декабря – 2 января)");
  });

  test("leap day", () => {
    expect(stageTitle({ dayFrom: 1, dayTo: 2 }, "2028-02-28")).toBe("1-2 день (28-29 февраля)");
  });
});

describe("stageTone: colour by order", () => {
  test("yellow, blue, grey, then from yellow again", () => {
    expect([0, 1, 2, 3, 4, 5].map(stageTone)).toEqual(["accent", "info", "neutral", "accent", "info", "neutral"]);
  });
});

describe("recommendationBlocks", () => {
  const all = { recommendations: "Диета", warningSigns: "Рвота — к врачу", followUp: "Осмотр на 10-й день" };

  test("all three in the frame order", () => {
    expect(recommendationBlocks(all)).toEqual([
      { kind: "text", text: "Диета" },
      { kind: "warning", text: "Рвота — к врачу" },
      { kind: "follow_up", text: "Осмотр на 10-й день" },
    ]);
  });

  test("empty and blank fields are not shown, text is trimmed", () => {
    expect(recommendationBlocks({ recommendations: null, warningSigns: "  \n ", followUp: " Осмотр " })).toEqual([
      { kind: "follow_up", text: "Осмотр" },
    ]);
  });

  test("everything empty → no blocks («Рекомендаций пока нет»)", () => {
    expect(recommendationBlocks({ recommendations: "", warningSigns: null, followUp: " " })).toEqual([]);
  });
});
