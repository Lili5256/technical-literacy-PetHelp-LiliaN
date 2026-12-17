import { describe, expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { DoseCard, type DoseCardProps } from "@/components/dose-card";

const render = (props: Partial<DoseCardProps> = {}) =>
  renderToStaticMarkup(createElement(DoseCard, { medication: "Синулокс", dose: "250 мг", time: "09:00", ...props }));

describe("DoseCard", () => {
  test("unmarked: shows medication, dose, time and the «Дал» button", () => {
    const html = render();
    expect(html).toContain("Синулокс");
    expect(html).toContain("250 мг");
    expect(html).toContain("09:00");
    expect(html).toContain("<button");
    expect(html).toContain("Дал");
    expect(html).not.toContain("Дано в");
  });

  test("marked here: «Дано в HH:MM · вы» and no button", () => {
    const html = render({ mark: { time: "09:04", author: "вы", already: false } });
    expect(html).toContain("Дано в 09:04 · вы");
    expect(html).not.toContain("Уже дано");
    expect(html).not.toContain("<button");
  });

  test("marked by another member: «Уже дано в HH:MM · Анна» and no button, even when current", () => {
    const html = render({ mark: { time: "09:04", author: "Анна", already: true }, current: true });
    expect(html).toContain("Уже дано в 09:04 · Анна");
    expect(html).not.toContain("<button");
    expect(html).not.toContain("bg-accent");
  });

  test("already marked, mark not read back: «Уже дано», no button", () => {
    const html = render({ alreadyTaken: true, error: "Этот приём уже отмечен" });
    expect(html).toContain("Уже дано");
    expect(html).toContain("Этот приём уже отмечен");
    expect(html).not.toContain("<button");
  });

  test("failed mark: message with role=alert, the button stays", () => {
    const html = render({ error: "Не удалось отметить приём. Попробуйте ещё раз" });
    expect(html).toContain('role="alert"');
    expect(html).toContain("Не удалось отметить приём. Попробуйте ещё раз");
    expect(html).toContain("<button");
  });

  test("pending: the button is disabled", () => {
    expect(render({ pending: true })).toMatch(/<button[^>]*disabled/);
  });
});
