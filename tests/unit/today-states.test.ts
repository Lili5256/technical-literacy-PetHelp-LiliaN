import { describe, expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { NOW, barsik } from "./fixtures/courses";
import { TodayScreen, type TodayView } from "@/components/today-screen";
import { toTodayDoses } from "@/lib/today/doses";
import { parseTodayState } from "@/lib/today-state";

const render = (view: TodayView) => renderToStaticMarkup(createElement(TodayScreen, { view, now: NOW }));

const liveView = (course = barsik): TodayView => ({
  kind: "live",
  course,
  doses: toTodayDoses(
    course.medications,
    [{ medicationId: "m1", takenAt: "2026-12-17T06:04:00Z", markedBy: "helper-id", authorName: "Анна" }],
    "owner-id",
  ),
});

describe("TodayScreen on live data", () => {
  test("pet, course title, «День N из M», Moscow date and doses from the database", () => {
    const html = render(liveView());
    expect(html).toContain("Барсик");
    expect(html).toContain("Кот");
    expect(html).toContain("Лечение Барсика");
    expect(html).toContain("День 2 из 10");
    expect(html).toContain("17 декабря 2026");
    expect(html).toContain("Мелоксидил");
    expect(html).toContain("Уже дано в 09:04 · Анна");
    // 09:00 is marked: two «Дал» buttons left, the 14:00 card is Current.
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html.indexOf("bg-accent")).toBeGreaterThan(html.indexOf("Уже дано"));
  });

  test("course not started or finished: no «Дал», link to the course", () => {
    for (const [startDate, endDate, label] of [
      ["2026-12-20", "2026-12-25", "Начнётся 20.12"],
      ["2026-12-01", "2026-12-10", "Курс завершён"],
    ]) {
      const html = render(liveView({ ...barsik, startDate, endDate }));
      expect(html).toContain(label);
      expect(html).toContain("Сегодня приёмов по этому курсу нет");
      expect(html).toContain(`href="/courses/${barsik.id}"`);
      expect(html).not.toContain("<button");
    }
  });

  test("no courses: «Курсов пока нет» and «Мои курсы»", () => {
    const html = render({ kind: "no_courses" });
    expect(html).toContain("Курсов пока нет");
    expect(html).toContain('href="/courses"');
    expect(html).not.toContain("<button");
  });

  test("load error keeps the title and retries the same course", () => {
    const html = render({ kind: "error", retryHref: `/today?course=${barsik.id}` });
    expect(html).toContain("Не получилось загрузить приёмы");
    expect(html).toContain('role="alert"');
    expect(html).toContain(`href="/today?course=${barsik.id}"`);
  });
});

describe("TodayScreen demo states (?state=)", () => {
  test("demo header: the seed course of the design (Рони, day 2 of 10)", () => {
    for (const state of ["loading", "empty", "error"] as const) {
      const html = render({ kind: "demo", state });
      expect(html).toContain("Рони");
      // Pet Card shows the breed instead of the species, the age and the sex (spec 014).
      expect(html).toContain("Бернский зенненхунд");
      expect(html).toContain("3 года");
      expect(html).toContain('aria-label="самец"');
      expect(html).toContain("Лечение Рони");
      expect(html).toContain("День 2 из 10");
      expect(html).not.toContain("Барсик");
    }
  });

  test("loading: skeletons with a screen-reader text", () => {
    const html = render({ kind: "demo", state: "loading" });
    expect(html).toContain("Загружаем приёмы");
    expect(html).toContain('aria-busy="true"');
  });

  test("empty: «На сегодня приёмов нет» and a link to «Мои курсы»", () => {
    const html = render({ kind: "demo", state: "empty" });
    expect(html).toContain("На сегодня приёмов нет");
    expect(html).toContain('href="/courses"');
  });

  test("error: «Не получилось загрузить приёмы» and «Повторить» to /today", () => {
    const html = render({ kind: "demo", state: "error" });
    expect(html).toContain("Не получилось загрузить приёмы");
    expect(html).toContain("Повторить");
    expect(html).toContain('href="/today"');
    expect(html).toContain('role="alert"');
  });
});

describe("parseTodayState", () => {
  test("known values and fallback", () => {
    expect(parseTodayState("loading")).toBe("loading");
    expect(parseTodayState("empty")).toBe("empty");
    expect(parseTodayState("error")).toBe("error");
    expect(parseTodayState("success")).toBe("success");
    expect(parseTodayState(undefined)).toBe("success");
    expect(parseTodayState("oops")).toBe("success");
    expect(parseTodayState(["empty", "error"])).toBe("empty");
  });
});
