import { describe, expect, test } from "vitest";
import { addDays, dayKind, dayNav, isIsoDate, resolveDate } from "@/lib/today/day";
import { todayHref } from "@/lib/today/links";

const START = "2026-12-17";
const END = "2026-12-26";

describe("resolveDate: the shown day stays within the course", () => {
  test("no date or a broken one: today when the course is running", () => {
    expect(resolveDate(undefined, START, END, "2026-12-18")).toBe("2026-12-18");
    expect(resolveDate("18.12.2026", START, END, "2026-12-18")).toBe("2026-12-18");
    expect(resolveDate("2026-02-30", START, END, "2026-12-18")).toBe("2026-12-18");
    expect(resolveDate(["2026-12-20"], START, END, "2026-12-18")).toBe("2026-12-18");
  });

  test("a date inside the course is kept", () => {
    expect(resolveDate("2026-12-20", START, END, "2026-12-18")).toBe("2026-12-20");
    expect(resolveDate(START, START, END, "2026-12-18")).toBe(START);
    expect(resolveDate(END, START, END, "2026-12-18")).toBe(END);
  });

  test("before the start → first day, after the end → last day", () => {
    expect(resolveDate("2026-12-01", START, END, "2026-12-18")).toBe(START);
    expect(resolveDate("2027-01-10", START, END, "2026-12-18")).toBe(END);
  });

  test("course not started yet → first day; finished → last day", () => {
    expect(resolveDate(undefined, START, END, "2026-12-10")).toBe(START);
    expect(resolveDate(undefined, START, END, "2027-01-05")).toBe(END);
  });
});

describe("dayNav: arrows within the course", () => {
  test("middle day: both arrows", () => {
    expect(dayNav("2026-12-20", START, END)).toEqual({ prev: "2026-12-19", next: "2026-12-21" });
  });

  test("first day: no «‹»; last day: no «›»", () => {
    expect(dayNav(START, START, END)).toEqual({ prev: null, next: "2026-12-18" });
    expect(dayNav(END, START, END)).toEqual({ prev: "2026-12-25", next: null });
  });

  test("one-day course: no arrows", () => {
    expect(dayNav(START, START, START)).toEqual({ prev: null, next: null });
  });

  test("month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
  });
});

test("dayKind: past, today, future", () => {
  expect(dayKind("2026-12-17", "2026-12-18")).toBe("past");
  expect(dayKind("2026-12-18", "2026-12-18")).toBe("today");
  expect(dayKind("2026-12-19", "2026-12-18")).toBe("future");
});

test("isIsoDate", () => {
  expect(isIsoDate("2028-02-29")).toBe(true);
  expect(isIsoDate("2027-02-29")).toBe(false);
  expect(isIsoDate("2026-1-5")).toBe(false);
});

test("todayHref: fixed order, empty values left out", () => {
  expect(todayHref({})).toBe("/today");
  expect(todayHref({ stack: "open", date: "2026-12-18", pet: "p1" })).toBe("/today?pet=p1&date=2026-12-18&stack=open");
  expect(todayHref({ course: "c1", date: "" })).toBe("/today?course=c1");
});
