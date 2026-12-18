import { describe, expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { TabBar, type TabId } from "@/components/tab-bar";

const render = (active: TabId) => renderToStaticMarkup(createElement(TabBar, { active }));

describe("TabBar", () => {
  test("three tabs with their addresses and labels", () => {
    const html = render("home");
    for (const [href, label] of [
      ["/", "Главная"],
      ["/today", "Сегодня"],
      ["/profile", "Профиль"],
    ]) {
      // next/link renders href after the other attributes.
      expect(html).toMatch(new RegExp(`<a [^>]*href="${href}">.*?${label}</span></a>`));
    }
  });

  test("exactly one active tab, on the right link", () => {
    for (const [active, href] of [
      ["home", "/"],
      ["today", "/today"],
      ["profile", "/profile"],
    ] as const) {
      const html = render(active);
      expect(html.match(/aria-current="page"/g)).toHaveLength(1);
      expect(html).toMatch(new RegExp(`<a aria-current="page" [^>]*href="${href}">`));
      // The active tab is marked not only by color: filled circle and semibold label.
      expect(html.match(/bg-primary/g)).toHaveLength(1);
      expect(html.match(/font-semibold/g)).toHaveLength(1);
    }
  });
});

describe("TabBar motion (spec 017)", () => {
  test("the bar keeps its place during screen changes; one shared circle on the active tab", () => {
    for (const active of ["home", "today", "profile"] as const) {
      const html = render(active);
      expect(html).toContain('style="view-transition-name:tab-bar"');
      // The circle is a separate element (name tab-indicator), drawn only on the active tab.
      expect(html.match(/rounded-pill bg-primary/g)).toHaveLength(1);
      const activeLink = /<a aria-current="page"[^>]*>(.*?)<\/a>/.exec(html)?.[1] ?? "";
      expect(activeLink).toContain("bg-primary");
    }
  });
});
