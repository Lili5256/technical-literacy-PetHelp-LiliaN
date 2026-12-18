import Link from "next/link";
import { ChevronIcon } from "@/components/icons";

const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12-18" -> "18 декабря 2026". */
export function longDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return dateFormat.format(new Date(Date.UTC(y, m - 1, d))).replace(/\s*г\.$/, "");
}

const arrow =
  "flex size-11 shrink-0 items-center justify-center rounded-pill focus-visible:outline-2 focus-visible:outline-primary";

function Arrow({ href, direction, label }: { href: string | null; direction: "left" | "right"; label: string }) {
  if (!href) {
    // Outside the course: not a link, so it cannot be activated; muted color + aria-disabled.
    return (
      <span aria-disabled="true" aria-label={label} role="link" className={`${arrow} text-on-canvas-muted`}>
        <ChevronIcon direction={direction} />
      </span>
    );
  }
  return (
    // Same screen, another ?date=: no history entry per day, no scroll to the top.
    <Link href={href} replace scroll={false} aria-label={label} className={`${arrow} text-surface hover:opacity-90`}>
      <ChevronIcon direction={direction} />
    </Link>
  );
}

// Day switcher of the Figma frame «Сегодня»: «‹ 10 декабря 2026 ›». Arrows are ?date= links within the course.
export function DayNav({ date, prevHref, nextHref }: { date: string; prevHref: string | null; nextHref: string | null }) {
  return (
    <nav aria-label="Выбор дня" className="flex items-center justify-center">
      <Arrow href={prevHref} direction="left" label="Предыдущий день" />
      <p className="font-display text-label text-surface">
        <time dateTime={date}>{longDate(date)}</time>
      </p>
      <Arrow href={nextHref} direction="right" label="Следующий день" />
    </nav>
  );
}
