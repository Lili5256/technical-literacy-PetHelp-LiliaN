import { describe, expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { CoursesScreen } from "@/components/courses-screen";
import type { TodayState } from "@/lib/today-state";
import { barsik, NOW, roni } from "./fixtures/courses";

const render = (state: TodayState) =>
  renderToStaticMarkup(createElement(CoursesScreen, { state, courses: [barsik, roni], now: NOW }));

describe("CoursesScreen states", () => {
  test("success: course cards from data link to their course pages", () => {
    const html = render("success");
    expect(html).toContain("Барсик");
    expect(html).toContain("Кот");
    expect(html).toContain("Лечение Рони");
    expect(html).toContain("Собака");
    expect(html).toContain("День 2 из 10");
    expect(html).toContain("День 5 из 14");
    expect(html).toContain("Следующий приём 14:00 · Мелоксидил");
    expect(html).toContain("Следующий приём 19:00 · Трамадол");
    expect(html).toContain(`href="/courses/${barsik.id}"`);
    expect(html).toContain(`href="/courses/${roni.id}"`);
    expect(html).toContain('href="/courses/new"');
    expect(html).not.toContain("Не удалось загрузить курсы");
  });

  test("success: role of the user in each course", () => {
    const html = render("success");
    expect(html).toContain("Вы — владелец");
    expect(html).toContain("Вы — помощник");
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
