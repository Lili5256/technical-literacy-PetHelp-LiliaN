import { describe, expect, test, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { NOW } from "./fixtures/courses";
import { TodayScreen, type TodaySheets, type TodayView } from "@/components/today-screen";
import { moscowNow } from "@/lib/courses/schedule";
import { dayNav } from "@/lib/today/day";
import { DEMO_MUSE_ID, DEMO_PLAN, DEMO_RONI_ID, demoTodayData } from "@/lib/today/demo";
import type { TodayData } from "@/lib/today/queries";
import { parseTodayState } from "@/lib/today-state";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const TODAY = moscowNow(NOW).date; // 2026-12-17
const render = (view: TodayView) => renderToStaticMarkup(createElement(TodayScreen, { view, now: NOW }));
const SHEETS: TodaySheets = {
  open: null,
  planHref: "/today?sheet=plan",
  recommendationsHref: "/today?sheet=recommendations",
  closeHref: "/today",
  plan: null,
};
const live = (data: TodayData = demoTodayData(TODAY), stackOpen = false, sheets: TodaySheets = SHEETS): TodayView => ({
  kind: "live",
  data,
  stackOpen,
  query: {},
  sheets,
});
const count = (html: string, text: string) => html.split(text).length - 1;
/** The screen without its sheets (their «Закрыть» buttons are not dose buttons). */
const screenOnly = (html: string) => html.replace(/<dialog[\s\S]*?<\/dialog>/g, "");

describe("TodayScreen (frames «Сегодня» and «Сегодня 2»)", () => {
  test("top to bottom: back, pets, course, day, doses panel, tab bar", () => {
    const html = render(live());
    const order = [
      'aria-label="На главную"',
      'aria-label="Питомцы"',
      "Лечение Рони",
      "День 2 из 10",
      "17 декабря 2026",
      "Приём лекарств",
      'href="/today?sheet=plan"',
      'href="/today?sheet=recommendations"',
      "Основная навигация",
    ];
    const positions = order.map((t) => html.indexOf(t));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    // «‹» leads home, to the same pet.
    expect(html).toContain(`href="/?pet=${DEMO_RONI_ID}"`);
    // The selected pet first, the other one links to its day; no pencil until the pet sheet (018).
    expect(html.indexOf("Рони")).toBeLessThan(html.indexOf("Муза"));
    expect(html).toContain(`href="/today?pet=${DEMO_MUSE_ID}"`);
    expect(html).not.toContain("Изменить питомца");
  });

  test("collapsed stack: the first marked card, layers, a link to ?stack=open", () => {
    const html = render(live());
    expect(html).toContain('href="/today?stack=open"');
    expect(html).toContain("показать все отмеченные приёмы (5)");
    expect(html).toContain("Принято 1 таблетка 20 мг");
    expect(html).not.toContain("Маропитант");
    expect(count(html, "bg-info-soft")).toBe(4);
    // Current «Трамадол» with two buttons, then the upcoming feedings.
    expect(screenOnly(html).match(/<button/g)).toHaveLength(2);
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
    expect(screenOnly(html)).not.toContain("<button");
    expect(count(html, "Не отмечено")).toBe(8);
  });

  test("future day: all upcoming, no buttons", () => {
    const data = demoTodayData(TODAY);
    const html = render(live({ ...data, kind: "future", doses: data.doses.map((d) => ({ ...d, mark: null })) }));
    expect(screenOnly(html)).not.toContain("<button");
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

describe("TodayScreen: «План лечения» and «Рекомендации» (frames 11:614 and 11:701)", () => {
  test("two buttons under the panel, plan yellow and recommendations orange; sheets closed, plan not read", () => {
    const html = render(live());
    expect(html).toMatch(/<a class="[^"]*bg-accent[^"]*" href="\/today\?sheet=plan">План лечения<\/a>/);
    expect(html).toMatch(/<a class="[^"]*bg-primary[^"]*" href="\/today\?sheet=recommendations">Рекомендации<\/a>/);
    expect(html).toContain('data-sheet="plan"');
    expect(html).toContain('data-sheet="recommendations"');
    expect(html).not.toContain("1-3 день");
  });

  test("the helper sees the buttons too", () => {
    const data = demoTodayData(TODAY);
    const html = render(live({ ...data, course: { ...data.course, role: "helper" } }));
    expect(html).toContain("План лечения</a>");
    expect(html).toContain("Рекомендации</a>");
  });

  test("buttons stay when the day has no doses", () => {
    expect(render(live({ ...demoTodayData(TODAY), doses: [] }))).toContain("План лечения</a>");
  });

  test("open plan: title with the pet name, description, three stages with dates from the course start", () => {
    const html = render(live(demoTodayData(TODAY), false, { ...SHEETS, open: "plan", plan: DEMO_PLAN }));
    expect(html).toContain("План лечения Рони");
    expect(html).toContain("Назначено амбулаторное лечение");
    // Day 1 is yesterday (2026-12-16).
    expect(html).toContain("1-3 день (16-18 декабря)");
    expect(html).toContain("4-6 день (19-21 декабря)");
    expect(html).toContain("7-10 день (22-25 декабря)");
    expect(html).toContain("Дробное кормление Royal Canin Gastrointestinal Low Fat 50 гр 6 раз в сутки");
    expect(html).toContain("При отсутствии рвоты");
    const tones = ["bg-accent", "bg-info", "bg-neutral"].map((c) => html.indexOf(`rounded-card p-4 ${c}`));
    expect(tones.every((p) => p >= 0)).toBe(true);
    expect([...tones].sort((a, b) => a - b)).toEqual(tones);
  });

  test("open recommendations: text, the red block, the follow-up; empty fields hidden", () => {
    const html = render(live(demoTodayData(TODAY), false, { ...SHEETS, open: "recommendations", plan: DEMO_PLAN }));
    expect(html).toContain("Строгое соблюдение диеты");
    expect(html).toMatch(/border-danger bg-danger-soft[^"]*"><h3 class="sr-only">Когда срочно к врачу<\/h3><p[^>]*>При возобновлении рвоты/);
    expect(html).toContain("Контрольный осмотр");

    const partial = render(
      live(demoTodayData(TODAY), false, { ...SHEETS, open: "recommendations", plan: { ...DEMO_PLAN, warningSigns: "  " } }),
    );
    expect(partial).not.toContain("bg-danger-soft");
    expect(partial).toContain("Контрольный осмотр");

    const empty = render(
      live(demoTodayData(TODAY), false, {
        ...SHEETS,
        open: "recommendations",
        plan: { ...DEMO_PLAN, recommendations: null, warningSigns: "", followUp: null },
      }),
    );
    expect(empty).toContain("Рекомендаций пока нет");
  });

  test("read error inside the open sheet", () => {
    const html = render(live(demoTodayData(TODAY), false, { ...SHEETS, open: "plan", plan: "error" }));
    expect(html).toContain("Не получилось загрузить");
  });
});
