import { describe, expect, test, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { NOW } from "./fixtures/courses";
import { TodayScreen, type TodayView } from "@/components/today-screen";
import { moscowNow } from "@/lib/courses/schedule";
import { dayNav } from "@/lib/today/day";
import { DEMO_MUSE_ID, demoTodayData } from "@/lib/today/demo";
import type { TodayData } from "@/lib/today/queries";
import { parseTodayState } from "@/lib/today-state";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const TODAY = moscowNow(NOW).date; // 2026-12-17
const render = (view: TodayView) => renderToStaticMarkup(createElement(TodayScreen, { view, now: NOW }));
const live = (data: TodayData = demoTodayData(TODAY), stackOpen = false): TodayView => ({ kind: "live", data, stackOpen, query: {} });
const count = (html: string, text: string) => html.split(text).length - 1;

describe("TodayScreen (frames «Сегодня» and «Сегодня 2»)", () => {
  test("top to bottom: back, pets, course, day, doses panel, tab bar", () => {
    const html = render(live());
    const order = ['aria-label="На главную"', 'aria-label="Питомцы"', "Лечение Рони", "День 2 из 10", "17 декабря 2026", "Приём лекарств", "Основная навигация"];
    const positions = order.map((t) => html.indexOf(t));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(html).toContain('href="/courses"');
    // The selected pet first, the other one links to its day; no pencil until the pet sheet (018).
    expect(html.indexOf("Рони")).toBeLessThan(html.indexOf("Муза"));
    expect(html).toContain(`href="/today?pet=${DEMO_MUSE_ID}"`);
    expect(html).not.toContain("Изменить питомца");
    expect(html).not.toContain("План лечения");
    expect(html).not.toContain("Рекомендации");
  });

  test("collapsed stack: the first marked card, layers, a link to ?stack=open", () => {
    const html = render(live());
    expect(html).toContain('href="/today?stack=open"');
    expect(html).toContain("показать все отмеченные приёмы (5)");
    expect(html).toContain("Принято 1 таблетка 20 мг");
    expect(html).not.toContain("Маропитант");
    expect(count(html, "bg-info-soft")).toBe(4);
    // Current «Трамадол» with two buttons, then the upcoming feedings.
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html.indexOf("Трамадол")).toBeLessThan(html.indexOf("Кормление 4"));
    expect(html).toContain("Кормление 5");
  });

  test("open stack: all marked cards with who marked them, «Свернуть» back to the day", () => {
    const html = render(live(demoTodayData(TODAY), true));
    for (const name of ["Омепразол", "Маропитант", "Амоксициллин", "Кормление 2", "Кормление 3"]) expect(html).toContain(name);
    expect(html).toContain("Уже принято в 08:04 · Анна");
    expect(html).toMatch(/<a [^>]*href="\/today"[^>]*>Свернуть<\/a>/);
    expect(html).not.toContain("bg-info-soft");
  });

  test("past day: view only — no buttons, unmarked doses «Не отмечено»", () => {
    const data = demoTodayData(TODAY);
    const doses = data.doses.map((d) => ({ ...d, mark: null }));
    const html = render(live({ ...data, kind: "past", doses }));
    expect(html).not.toContain("<button");
    expect(count(html, "Не отмечено")).toBe(8);
  });

  test("future day: all upcoming, no buttons", () => {
    const data = demoTodayData(TODAY);
    const html = render(live({ ...data, kind: "future", doses: data.doses.map((d) => ({ ...d, mark: null })) }));
    expect(html).not.toContain("<button");
    expect(html).not.toContain("Не отмечено");
  });

  test("day arrows: links within the course, disabled outside", () => {
    const data = demoTodayData(TODAY);
    const middle = render(live(data, false));
    expect(middle).toContain('href="/today?date=2026-12-16"');
    expect(middle).toContain('href="/today?date=2026-12-18"');
    const first = render(live({ ...data, date: data.course.startDate, nav: dayNav(data.course.startDate, data.course.startDate, data.course.endDate) }));
    expect(first).toMatch(/<span aria-disabled="true" aria-label="Предыдущий день"/);
    expect(first).toContain('aria-label="Следующий день"');
  });

  test("pet without a course: empty state with «Новый курс»", () => {
    const data = demoTodayData(TODAY);
    const html = render(live({ ...data, selectedPetId: DEMO_MUSE_ID, course: null, doses: [] }));
    expect(html).toContain("Курса пока нет");
    expect(html).toContain("У питомца Муза нет курса лечения");
    expect(html).toContain('href="/courses/new"');
    expect(html.indexOf("Муза")).toBeLessThan(html.indexOf("Рони"));
    expect(html).not.toContain("Лечение Рони");
  });

  test("no pets and no courses: «Курсов пока нет»", () => {
    const html = render(live({ ...demoTodayData(TODAY), pets: [], selectedPetId: null, course: null, doses: [] }));
    expect(html).toContain("Курсов пока нет");
    expect(html).not.toContain('aria-label="Питомцы"');
  });

  test("a day without doses of its stage: «На этот день приёмов нет»", () => {
    expect(render(live({ ...demoTodayData(TODAY), doses: [] }))).toContain("На этот день приёмов нет");
  });

  test("load error retries the same address", () => {
    const html = render({ kind: "error", retryHref: "/today?pet=p1" });
    expect(html).toContain("Не получилось загрузить приёмы");
    expect(html).toContain('role="alert"');
    expect(html).toContain('href="/today?pet=p1"');
  });
});

describe("TodayScreen demo states (?state=)", () => {
  test("demo header: Рони, day 2 of 10, no day arrows", () => {
    for (const state of ["loading", "empty", "error"] as const) {
      const html = render({ kind: "demo", state });
      expect(html).toContain("Рони");
      expect(html).toContain("Бернский зенненхунд");
      expect(html).toContain("3 года");
      expect(html).toContain("Лечение Рони");
      expect(html).toContain("День 2 из 10");
      expect(count(html, 'aria-disabled="true"')).toBe(2);
    }
  });

  test("loading: skeletons with a screen-reader text", () => {
    const html = render({ kind: "demo", state: "loading" });
    expect(html).toContain("Загружаем приёмы");
    expect(html).toContain('aria-busy="true"');
  });

  test("empty: «На этот день приёмов нет»", () => {
    expect(render({ kind: "demo", state: "empty" })).toContain("На этот день приёмов нет");
  });

  test("error: «Не получилось загрузить приёмы» and «Повторить» to /today", () => {
    const html = render({ kind: "demo", state: "error" });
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
