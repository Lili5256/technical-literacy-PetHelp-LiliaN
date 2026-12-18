import { describe, expect, test } from "vitest";
import { petAge, plural } from "@/lib/pets/age";

const TODAY = "2026-12-18";
const yearsAgo = (n: number) => `${2026 - n}-12-18`;

describe("petAge", () => {
  test("years: год / года / лет", () => {
    const cases: [number, string][] = [
      [1, "1 год"],
      [2, "2 года"],
      [3, "3 года"],
      [4, "4 года"],
      [5, "5 лет"],
      [11, "11 лет"],
      [12, "12 лет"],
      [14, "14 лет"],
      [21, "21 год"],
      [22, "22 года"],
      [25, "25 лет"],
      [111, "111 лет"],
    ];
    for (const [years, label] of cases) expect(petAge(yearsAgo(years), TODAY)).toBe(label);
  });

  test("birthday not reached yet this year", () => {
    expect(petAge("2023-12-19", TODAY)).toBe("2 года");
    expect(petAge("2023-12-18", TODAY)).toBe("3 года");
  });

  test("born on 29 February: a full year from 1 March in a common year", () => {
    expect(petAge("2024-02-29", "2025-02-28")).toBe("11 месяцев");
    expect(petAge("2024-02-29", "2025-03-01")).toBe("1 год");
    expect(petAge("2024-02-29", "2028-02-29")).toBe("4 года");
  });

  test("younger than a year: months; younger than a month", () => {
    expect(petAge("2026-11-18", TODAY)).toBe("1 месяц");
    expect(petAge("2026-10-18", TODAY)).toBe("2 месяца");
    expect(petAge("2026-07-18", TODAY)).toBe("5 месяцев");
    expect(petAge("2025-12-19", TODAY)).toBe("11 месяцев");
    expect(petAge("2026-11-19", TODAY)).toBe("меньше месяца");
    expect(petAge(TODAY, TODAY)).toBe("меньше месяца");
  });

  test("empty, invalid or future date: no age", () => {
    expect(petAge(null, TODAY)).toBeNull();
    expect(petAge(undefined, TODAY)).toBeNull();
    expect(petAge("", TODAY)).toBeNull();
    expect(petAge("18.12.2023", TODAY)).toBeNull();
    expect(petAge("2026-12-19", TODAY)).toBeNull();
  });
});

test("plural: Russian forms", () => {
  const f = (n: number) => plural(n, "год", "года", "лет");
  expect([0, 1, 2, 5, 10, 11, 13, 20, 21, 101, 104, 112].map(f)).toEqual([
    "лет", "год", "года", "лет", "лет", "лет", "лет", "лет", "год", "год", "года", "лет",
  ]);
});
