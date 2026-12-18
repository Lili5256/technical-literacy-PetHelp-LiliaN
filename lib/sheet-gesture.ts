// Swipe-down of a bottom sheet (spec 017): close or snap back. Pure, unit-tested.

/** A drag shorter than this (px) is a tap, not a swipe. */
export const TAP_SLOP = 8;
/** Released past this share of the panel height — closes. */
export const CLOSE_SHARE = 0.25;
/** A fast flick down (px/ms) closes even when short. */
export const FLICK_VELOCITY = 0.5;

export type SwipeDecision = "close" | "return";

/**
 * offset — how far the panel is dragged down (px, negative = up); height — panel height (px);
 * velocity — speed of the last movement (px/ms, positive = down).
 */
export function sheetSwipeDecision(offset: number, height: number, velocity: number): SwipeDecision {
  if (!(offset >= TAP_SLOP)) return "return";
  if (height > 0 && offset > height * CLOSE_SHARE) return "close";
  return velocity > FLICK_VELOCITY ? "close" : "return";
}

/** The panel follows the finger down only; upward drags are held at 0. */
export function dragOffset(startY: number, currentY: number): number {
  return Math.max(0, currentY - startY);
}

export interface Sample {
  y: number;
  /** Event time, ms. */
  t: number;
}

/** Samples older than this before the last one do not count for the release speed. */
export const VELOCITY_WINDOW = 100;

/**
 * Speed (px/ms) at release: from the oldest sample within the last 100 ms to the last one.
 * Pointer events can share a timestamp; a window instead of the last two samples keeps the speed real.
 * 0 when there is no time span.
 */
export function releaseVelocity(samples: Sample[]): number {
  const last = samples.at(-1);
  if (!last) return 0;
  const first = samples.find((s) => last.t - s.t <= VELOCITY_WINDOW) ?? last;
  const dt = last.t - first.t;
  return dt > 0 ? (last.y - first.y) / dt : 0;
}
