"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { Chip, Segmented } from "@/components/ui/chip";
import type { CalendarView } from "@/lib/home/home";

export interface CalendarBlockProps {
  /** The view of the address (?calendar=month — the month). */
  initial: CalendarView;
  /** Addresses of the two views: the links work without JavaScript; the address is kept in step on a switch. */
  weekHref: string;
  monthHref: string;
  week: ReactNode;
  month: ReactNode;
  /** «Лечение» — under the calendar, in the same panel (frames 8:403 and 11:111). */
  children: ReactNode;
}

/**
 * «Календарь», the «Неделя / Месяц» switch and the calendar panel. Both views come from the server; the switch
 * only shows the other one and writes the address with history.replaceState — no request, no scroll jump,
 * no loading screen (a navigation to ?calendar= would ask the server for the whole page again).
 */
export function CalendarBlock({ initial, weekHref, monthHref, week, month, children }: CalendarBlockProps) {
  const [view, setView] = useState<CalendarView>(initial);

  function show(next: CalendarView, href: string) {
    return (event: MouseEvent<HTMLAnchorElement>) => {
      // A new tab, a modified click and the like stay ordinary links.
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      setView(next);
      window.history.replaceState(null, "", href);
    };
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4">
        <h2 id="calendar-title" className="font-display text-label text-surface">
          Календарь
        </h2>
        <Segmented label="Вид календаря">
          <Chip href={weekHref} selected={view === "week"} onClick={show("week", weekHref)}>
            Неделя
          </Chip>
          <Chip href={monthHref} selected={view === "month"} onClick={show("month", monthHref)}>
            Месяц
          </Chip>
        </Segmented>
      </div>
      <section aria-labelledby="calendar-title" className="flex flex-col gap-6 rounded-card bg-muted px-2 pt-6 pb-8 text-ink">
        {view === "week" ? week : month}
        {/* The month (11:111) has a line between the grid and «Лечение»; the week (8:403) has none. */}
        <div className={view === "month" ? "flex flex-col gap-4 border-t border-ink pt-6" : "flex flex-col gap-4"}>
          <h2 className="px-4 font-display text-heading-s">Лечение</h2>
          <div className="flex flex-col gap-6">{children}</div>
        </div>
      </section>
    </div>
  );
}
