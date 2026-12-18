import { describe, expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { DoseCard, type DoseCardProps } from "@/components/dose-card";

const render = (props: Partial<DoseCardProps> = {}) =>
  renderToStaticMarkup(
    createElement(DoseCard, { title: "Омепразол", dose: "1 таблетка 20 мг", time: "07:00", state: "upcoming", ...props }),
  );

describe("DoseCard (UI-kit Dose Card)", () => {
  test("upcoming: title, time, dose; no check, no buttons", () => {
    const html = render();
    expect(html).toContain("Омепразол");
    expect(html).toContain("07:00");
    expect(html).toContain(">1 таблетка 20 мг<");
    expect(html).not.toContain("<button");
    expect(html).not.toContain('aria-label="Принято"');
    expect(html).not.toContain("bg-accent");
  });

  test("taken: check, «Принято <доза>» and who marked it", () => {
    const html = render({ state: "taken", markNote: "Уже принято в 07:04 · Анна" });
    expect(html).toContain('aria-label="Принято"');
    expect(html).toContain("Принято 1 таблетка 20 мг");
    expect(html).toContain("Уже принято в 07:04 · Анна");
    expect(html).not.toContain("<button");
  });

  test("skipped: no check, «Пропущено <доза>»", () => {
    const html = render({ state: "skipped", markNote: "Пропущено в 07:04 · вы" });
    expect(html).not.toContain('aria-label="Принято"');
    expect(html).toContain("Пропущено 1 таблетка 20 мг");
    expect(html).not.toContain("<button");
  });

  test("missed (past day): «Не отмечено <доза>», no buttons", () => {
    const html = render({ state: "missed" });
    expect(html).toContain("Не отмечено 1 таблетка 20 мг");
    expect(html).not.toContain("<button");
  });

  test("current: yellow card, Title, «Принято» and «Пропущено»", () => {
    const html = render({ state: "current" });
    expect(html).toContain("bg-accent");
    expect(html).toContain("text-title font-bold");
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).toMatch(/<button[^>]*>Принято<\/button>/);
    expect(html).toMatch(/<button[^>]*>Пропущено<\/button>/);
  });

  test("current, pending: both buttons disabled; failed mark: role=alert, buttons stay", () => {
    expect(render({ state: "current", pending: true }).match(/<button[^>]*disabled/g)).toHaveLength(2);
    const html = render({ state: "current", error: "Не удалось отметить приём. Попробуйте ещё раз" });
    expect(html).toContain('role="alert"');
    expect(html.match(/<button/g)).toHaveLength(2);
  });

  test("mark not read back: «Отмечено <доза>»", () => {
    expect(render({ state: "skipped", prefix: "Отмечено" })).toContain("Отмечено 1 таблетка 20 мг");
  });
});
