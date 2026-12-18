import { describe, expect, test, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { closeSheetHref, openSheetHref, sheetFromParams } from "@/lib/sheet";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

describe("sheetFromParams", () => {
  test("open sheet from ?sheet=", () => {
    expect(sheetFromParams({ sheet: "plan" })).toBe("plan");
    expect(sheetFromParams({ sheet: "pet-edit", pet: "x" })).toBe("pet-edit");
    expect(sheetFromParams({ sheet: ["plan", "visit"] })).toBe("plan");
  });

  test("no sheet: absent, empty or not a valid name", () => {
    expect(sheetFromParams({})).toBeNull();
    expect(sheetFromParams({ sheet: "" })).toBeNull();
    expect(sheetFromParams({ sheet: "Plan" })).toBeNull();
    expect(sheetFromParams({ sheet: "../x" })).toBeNull();
    expect(sheetFromParams({ sheet: "plan-" })).toBeNull();
  });
});

describe("openSheetHref / closeSheetHref", () => {
  test("open adds or replaces sheet and keeps other parameters", () => {
    expect(openSheetHref("/today", {}, "plan")).toBe("/today?sheet=plan");
    expect(openSheetHref("/today", { pet: "p1", date: "2026-12-18" }, "plan")).toBe(
      "/today?pet=p1&date=2026-12-18&sheet=plan",
    );
    expect(openSheetHref("/today", { sheet: "plan", pet: "p1" }, "recommendations")).toBe(
      "/today?pet=p1&sheet=recommendations",
    );
    expect(() => openSheetHref("/today", {}, "Bad name")).toThrow();
  });

  test("close removes only sheet", () => {
    expect(closeSheetHref("/today", { sheet: "plan" })).toBe("/today");
    expect(closeSheetHref("/today", { sheet: "plan", pet: "p1", date: "2026-12-18" })).toBe(
      "/today?pet=p1&date=2026-12-18",
    );
    expect(closeSheetHref("/", { sheet: "visit", course: "c 1" })).toBe("/?course=c+1");
    expect(closeSheetHref("/today", {})).toBe("/today");
  });

  test("only same-site paths", () => {
    expect(closeSheetHref("//evil.example", { sheet: "plan" })).toBe("/");
    expect(closeSheetHref("javascript:alert(1)", {})).toBe("/");
  });
});

describe("BottomSheet markup", () => {
  test("dialog labelled by its title, handle and a «Закрыть» button", async () => {
    const { BottomSheet } = await import("@/components/bottom-sheet");
    const html = renderToStaticMarkup(
      createElement(BottomSheet, {
        name: "plan",
        open: true,
        closeHref: "/today",
        title: "План лечения",
        children: "Текст",
      }),
    );
    expect(html).toMatch(/^<dialog[^>]*data-sheet="plan"/);
    const labelledBy = /aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(labelledBy).toBeTruthy();
    expect(html).toContain(`id="${labelledBy}"`);
    expect(html).toContain("План лечения");
    expect(html).toContain("rounded-t-sheet");
    expect(html).toContain("backdrop:bg-scrim");
    expect(html).toMatch(/<button [^>]*type="button"[^>]*>Закрыть<\/button>/);
    expect(html).toContain("Текст");
    // Opened by showModal() after hydration, never as a non-modal open dialog from the server.
    expect(html).not.toMatch(/<dialog[^>]* open(=|>| )/);
  });
});

describe("BottomSheet: swipe zone, touch and the loading state (spec 017)", () => {
  test("handle is a full-width drag zone without page scroll; content scrolls inside only", async () => {
    const { BottomSheet } = await import("@/components/bottom-sheet");
    const html = renderToStaticMarkup(
      createElement(BottomSheet, { name: "plan", open: true, closeHref: "/today", title: "План", children: "Текст" }),
    );
    expect(html).toMatch(/<div data-sheet-handle="" aria-hidden="true" class="[^"]*w-full[^"]*touch-none/);
    expect(html).toMatch(/<dialog[^>]*class="[^"]*overscroll-contain/);
    expect(html).toMatch(/class="[^"]*touch-pan-y overflow-y-auto overscroll-contain/);
    expect(html).not.toContain("aria-busy");
  });

  test("no content yet (opened by a link, the server has not answered) — a skeleton, aria-busy", async () => {
    const { BottomSheet } = await import("@/components/bottom-sheet");
    const html = renderToStaticMarkup(createElement(BottomSheet, { name: "plan", open: true, closeHref: "/today", title: "План" }));
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Загружаем");
  });
});

describe("SheetLink", () => {
  test("a plain link to the sheet address (works without JavaScript)", async () => {
    const { SheetLink } = await import("@/components/sheet-link");
    const html = renderToStaticMarkup(createElement(SheetLink, { href: "/today?sheet=plan", name: "plan" }, "План лечения"));
    expect(html).toBe('<a href="/today?sheet=plan">План лечения</a>');
  });
});
