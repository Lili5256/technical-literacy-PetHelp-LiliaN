// Screen states of /today, selected by the `state` search param (mock data only).
export type TodayState = "success" | "loading" | "empty" | "error";

const STATES: readonly TodayState[] = ["success", "loading", "empty", "error"];

/** Unknown or missing values fall back to "success". */
export function parseTodayState(value: string | string[] | undefined): TodayState {
  const raw = Array.isArray(value) ? value[0] : value;
  return STATES.find((s) => s === raw) ?? "success";
}
