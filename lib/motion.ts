// Motion tokens for element.animate: read from the CSS variables of app/globals.css (spec 017).

export type Duration = "short" | "medium" | "long";
export type Ease = "enter" | "exit" | "move";

const FALLBACK_MS: Record<Duration, number> = { short: 150, medium: 250, long: 400 };

function cssVar(name: string): string {
  return typeof document === "undefined" ? "" : getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** "250ms" / "0.25s" -> 250. */
export function parseDuration(value: string): number | null {
  const match = /^(\d*\.?\d+)(ms|s)$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * (match[2] === "s" ? 1000 : 1);
}

export function duration(name: Duration): number {
  return parseDuration(cssVar(`--duration-${name}`)) ?? FALLBACK_MS[name];
}

export function easing(name: Ease): string {
  return cssVar(`--ease-${name}`) || "ease";
}

/** With prefers-reduced-motion: reduce nothing moves: changes are instant. */
export function reducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
