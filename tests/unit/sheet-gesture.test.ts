import { describe, expect, test } from "vitest";
import { dragOffset, releaseVelocity, sheetSwipeDecision } from "@/lib/sheet-gesture";

describe("sheetSwipeDecision: close or return by offset and speed", () => {
  const H = 800; // panel height: a quarter is 200

  test("past a quarter of the height — close, even slowly", () => {
    expect(sheetSwipeDecision(201, H, 0)).toBe("close");
    expect(sheetSwipeDecision(400, H, 0.1)).toBe("close");
  });

  test("short and slow — return", () => {
    expect(sheetSwipeDecision(200, H, 0)).toBe("return");
    expect(sheetSwipeDecision(80, H, 0.3)).toBe("return");
  });

  test("short but a fast flick down — close", () => {
    expect(sheetSwipeDecision(40, H, 0.8)).toBe("close");
  });

  test("a fast flick up — return", () => {
    expect(sheetSwipeDecision(40, H, -1.2)).toBe("return");
  });

  test("a tap (moved less than 8) — return, whatever the speed", () => {
    expect(sheetSwipeDecision(0, H, 0)).toBe("return");
    expect(sheetSwipeDecision(7, H, 3)).toBe("return");
    expect(sheetSwipeDecision(-50, H, 0)).toBe("return");
  });

  test("unknown height: only a flick closes; NaN never closes", () => {
    expect(sheetSwipeDecision(300, 0, 0)).toBe("return");
    expect(sheetSwipeDecision(300, 0, 0.9)).toBe("close");
    expect(sheetSwipeDecision(Number.NaN, H, 5)).toBe("return");
  });
});

describe("dragOffset and releaseVelocity", () => {
  test("the panel follows the finger down only", () => {
    expect(dragOffset(100, 160)).toBe(60);
    expect(dragOffset(100, 40)).toBe(0);
  });

  test("speed over the last 100 ms in px/ms", () => {
    expect(releaseVelocity([{ y: 100, t: 1000 }, { y: 125, t: 1025 }, { y: 150, t: 1050 }])).toBe(1);
    expect(releaseVelocity([{ y: 150, t: 1050 }, { y: 140, t: 1070 }])).toBe(-0.5);
  });

  test("older samples do not count: a slow drag that ends with a flick is a flick", () => {
    const slow = Array.from({ length: 10 }, (_, i) => ({ y: 100 + i, t: 1000 + i * 50 })); // 1000..1450
    expect(releaseVelocity([...slow, { y: 170, t: 1500 }])).toBeCloseTo((170 - 108) / 100);
  });

  test("events with one timestamp do not make the speed zero if older samples are in the window", () => {
    expect(releaseVelocity([{ y: 100, t: 1000 }, { y: 125, t: 1016 }, { y: 150, t: 1016 }])).toBeCloseTo(50 / 16);
  });

  test("no samples or no time span — 0", () => {
    expect(releaseVelocity([])).toBe(0);
    expect(releaseVelocity([{ y: 100, t: 1000 }, { y: 150, t: 1000 }])).toBe(0);
  });
});
