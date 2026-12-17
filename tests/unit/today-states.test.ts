import { describe, expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { TodayScreen } from "@/components/today-screen";
import { parseTodayState, type TodayState } from "@/lib/today-state";

const render = (state: TodayState) =>
  renderToStaticMarkup(createElement(TodayScreen, { state, today: new Date(2026, 11, 17) }));

describe("TodayScreen states", () => {
  test("success: doses with «Дал»", () => {
    const html = render("success");
    expect(html).toContain("Синулокс");
    expect(html).toContain("Мелоксидил");
    expect(html).toContain("Дал");
    expect(html).toContain("17 декабря 2026");
    expect(html).not.toContain("Не удалось загрузить приёмы");
  });

  test("loading: skeletons with a screen-reader text", () => {
    const html = render("loading");
    expect(html).toContain("Загружаем приёмы");
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain("Синулокс");
  });

  test("empty: «На сегодня приёмов нет» and a link to «Мои курсы»", () => {
    const html = render("empty");
    expect(html).toContain("На сегодня приёмов нет");
    expect(html).toContain('href="/courses"');
    expect(html).not.toContain("Синулокс");
  });

  test("error: «Не получилось загрузить приёмы» and «Повторить» to /today", () => {
    const html = render("error");
    expect(html).toContain("Не получилось загрузить приёмы");
    expect(html).toContain("Повторить");
    expect(html).toContain('href="/today"');
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("Синулокс");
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
