import { describe, expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { CoursesScreen } from "@/components/courses-screen";
import type { TodayState } from "@/lib/today-state";

const render = (state: TodayState) => renderToStaticMarkup(createElement(CoursesScreen, { state }));

describe("CoursesScreen states", () => {
  test("success: two course cards linking to /today", () => {
    const html = render("success");
    expect(html).toContain("Барсик");
    expect(html).toContain("Рони");
    expect(html).toContain("Лечение Рони");
    expect(html).toContain("День 5 из 14");
    expect(html).toContain("Следующий приём 19:00 · Трамадол");
    expect(html.match(/href="\/today"/g)?.length).toBeGreaterThanOrEqual(3); // 2 cards + tab bar
    expect(html).toContain("truncate");
    expect(html).not.toContain("Не удалось загрузить курсы");
  });

  test("success: role from course_members is shown, unknown course has none", () => {
    const html = renderToStaticMarkup(
      createElement(CoursesScreen, { state: "success", roles: { "Лечение Барсика": "owner" } }),
    );
    expect(html).toContain("Вы — владелец");
    expect(html).not.toContain("Вы — помощник");
    const helper = renderToStaticMarkup(
      createElement(CoursesScreen, { state: "success", roles: { "Лечение Рони": "helper" } }),
    );
    expect(helper).toContain("Вы — помощник");
    expect(render("success")).not.toContain("Вы — ");
  });

  test("loading: skeletons with a screen-reader text", () => {
    const html = render("loading");
    expect(html).toContain("Загружаем курсы");
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain("Лечение Рони");
  });

  test("empty: «Курсов пока нет» and «Новый курс» to /courses/new", () => {
    const html = render("empty");
    expect(html).toContain("Курсов пока нет");
    expect(html).toContain("Новый курс");
    expect(html).toContain('href="/courses/new"');
    expect(html).not.toContain("Лечение Рони");
  });

  test("error: «Не удалось загрузить курсы» and «Повторить» to /courses", () => {
    const html = render("error");
    expect(html).toContain("Не удалось загрузить курсы");
    expect(html).toContain("Повторить");
    expect(html).toContain('href="/courses"');
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("Лечение Рони");
  });
});
