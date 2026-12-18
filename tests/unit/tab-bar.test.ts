import { describe, expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { TabBar, type TabId } from "@/components/tab-bar";

const render = (active: TabId) => renderToStaticMarkup(createElement(TabBar, { active }));

describe("TabBar", () => {
  test("three tabs with their addresses and labels", () => {
    const html = render("home");
    for (const [href, label] of [
      ["/courses", "Главная"],
      ["/today", "Сегодня"],
      ["/profile", "Профиль"],
    ]) {
      expect(html).toMatch(new RegExp(`<a href="${href}"[^>]*>.*?${label}</span></a>`));
    }
  });

  test("exactly one active tab, on the right link", () => {
    for (const [active, href] of [
      ["home", "/courses"],
      ["today", "/today"],
      ["profile", "/profile"],
    ] as const) {
      const html = render(active);
      expect(html.match(/aria-current="page"/g)).toHaveLength(1);
      expect(html).toContain(`<a href="${href}" aria-current="page"`);
      // The active tab is marked not only by color: filled circle and semibold label.
      expect(html.match(/bg-primary/g)).toHaveLength(1);
      expect(html.match(/font-semibold/g)).toHaveLength(1);
    }
  });
});
