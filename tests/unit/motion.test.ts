import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { optimisticMark } from "@/components/today-doses";
import { duration, parseDuration } from "@/lib/motion";
import { NOW } from "./fixtures/courses";

describe("motion tokens (app/globals.css)", () => {
  const css = readFileSync("app/globals.css", "utf8");

  test("durations and curves are declared once, in @theme static", () => {
    const block = /@theme static \{([\s\S]*?)\}/.exec(css)?.[1] ?? "";
    for (const name of ["--duration-short", "--duration-medium", "--duration-long", "--ease-enter", "--ease-exit", "--ease-move"]) {
      expect(block).toContain(`${name}:`);
      expect(css.split(`${name}:`)).toHaveLength(2);
    }
  });

  test("reduced motion turns off the sheet and the screen change", () => {
    const reduce = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*)\}\s*$/.exec(css)?.[1] ?? "";
    expect(reduce).toContain("dialog[data-sheet][open]");
    expect(reduce).toContain("::view-transition-group(*)");
  });

  test("parseDuration: ms and s; anything else — null", () => {
    expect(parseDuration("250ms")).toBe(250);
    expect(parseDuration(" 0.4s ")).toBe(400);
    expect(parseDuration("fast")).toBeNull();
    expect(parseDuration("")).toBeNull();
  });

  test("without a document (server, tests) durations fall back to the token values", () => {
    expect([duration("short"), duration("medium"), duration("long")]).toEqual([150, 250, 400]);
  });
});

describe("optimisticMark", () => {
  test("shown at once after a press: Moscow time now, by «вы», made in this window", () => {
    // NOW = 2026-12-17 09:00 UTC = 12:00 in Moscow.
    expect(optimisticMark("taken", NOW)).toEqual({ status: "taken", time: "12:00", author: "вы", already: false });
    expect(optimisticMark("skipped", NOW).status).toBe("skipped");
  });
});
