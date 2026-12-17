import { describe, expect, test } from "vitest";
import { MARK_ERROR_MESSAGES, markDoseError } from "@/lib/today/mark-errors";

const RAW = /duplicate|violates|unique|constraint|PGRST|dose_marks|policy|fetch/i;

describe("markDoseError", () => {
  test("23505 (unique medication_id + taken_on) -> «Этот приём уже отмечен»", () => {
    const mapped = markDoseError({
      code: "23505",
      message: 'duplicate key value violates unique constraint "dose_marks_once_per_day"',
      details: "Key (medication_id, taken_on)=(…) already exists.",
    });
    expect(mapped).toEqual({ kind: "already", message: "Этот приём уже отмечен" });
  });

  test("RLS refusal, missing medication or bad id -> no access", () => {
    for (const code of ["42501", "23503", "22P02"]) {
      const mapped = markDoseError({ code, message: 'new row violates row-level security policy for table "dose_marks"' });
      expect(mapped.kind).toBe("forbidden");
      expect(mapped.message).toBe(MARK_ERROR_MESSAGES.forbidden);
    }
  });

  test("network and unknown errors -> «Не удалось отметить приём. Попробуйте ещё раз»", () => {
    for (const error of [{ message: "TypeError: fetch failed" }, { code: "PGRST301", message: "JWT expired" }, null, undefined]) {
      expect(markDoseError(error)).toEqual({ kind: "failed", message: "Не удалось отметить приём. Попробуйте ещё раз" });
    }
  });

  test("no raw database text in any message", () => {
    for (const message of Object.values(MARK_ERROR_MESSAGES)) expect(message).not.toMatch(RAW);
  });
});
