import Link from "next/link";
import {
  calendarMarks,
  dayName,
  dayNumber,
  monthGrid,
  monthTitle,
  weekDays,
  weekTitle,
  WEEKDAYS,
  weekdayIndex,
  type CalendarCourse,
  type DayMark,
} from "@/lib/home/calendar";
import type { CalendarView } from "@/lib/home/home";
import { todayHref } from "@/lib/today/links";
import { cn } from "@/lib/utils";

/** Dots under the number: a course day — primary, a visit day — success (DESIGN.md, «Главная»). */
function Dots({ mark }: { mark: DayMark | undefined }) {
  return (
    <span aria-hidden="true" className="flex h-1.5 items-center justify-center gap-2">
      {mark?.courseId && <span data-dot="course" className="size-1.5 rounded-pill bg-primary" />}
      {mark?.visit && <span data-dot="visit" className="size-1.5 rounded-pill bg-success" />}
    </span>
  );
}

/** Accessible name of a day: «Четверг, 10 декабря, сегодня, день курса, приём у врача». */
function label(date: string, today: string, mark: DayMark | undefined): string {
  return [dayName(date), date === today && "сегодня", mark?.courseId && "день курса", mark?.visit && "приём у врача"]
    .filter(Boolean)
    .join(", ");
}

/**
 * One day: weekday (week only), number, dots. Today — a dark capsule with primary text, as in the frames.
 * A course day is a link to «Today» of that course and day; other days are plain text.
 */
function Day({ date, today, mark, withWeekday }: { date: string; today: string; mark: DayMark | undefined; withWeekday: boolean }) {
  const isToday = date === today;
  const body = (
    <>
      {withWeekday && (
        <span aria-hidden="true" className={isToday ? "text-body text-primary" : "text-body text-secondary"}>
          {WEEKDAYS[weekdayIndex(date)]}
        </span>
      )}
      <span aria-hidden="true" className={isToday ? "text-body font-bold text-primary" : "text-body text-ink"}>
        {dayNumber(date)}
      </span>
      <Dots mark={mark} />
    </>
  );
  const className = cn(
    "flex min-h-11 min-w-11 flex-col items-center justify-center rounded-pill px-2 py-2",
    isToday && "bg-canvas",
  );
  const name = label(date, today, mark);
  return mark?.courseId ? (
    <Link
      href={todayHref({ course: mark.courseId, date })}
      aria-label={name}
      aria-current={isToday ? "date" : undefined}
      className={cn(className, "hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary")}
    >
      {body}
    </Link>
  ) : (
    <span role="img" aria-label={name} className={className}>
      {body}
    </span>
  );
}

export interface HomeCalendarProps {
  view: CalendarView;
  today: string;
  courses: CalendarCourse[];
  preferredCourseId?: string;
}

/** Top of the calendar panel: the week (8:403) or the month (11:111). «Лечение» follows in the same panel. */
export function HomeCalendar({ view, today, courses, preferredCourseId }: HomeCalendarProps) {
  if (view === "week") {
    const days = weekDays(today);
    const marks = calendarMarks(days, courses, preferredCourseId);
    return (
      <div className="flex flex-col gap-6">
        <p className="text-center font-display text-heading-s">{weekTitle(today)}</p>
        <ul aria-label="Неделя" className="grid grid-cols-7 justify-items-center">
          {days.map((d) => (
            <li key={d}>
              <Day date={d} today={today} mark={marks.get(d)} withWeekday />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const weeks = monthGrid(today);
  const marks = calendarMarks(weeks.flat().filter((d): d is string => d !== null), courses, preferredCourseId);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-center font-display text-heading-s">{monthTitle(today)}</p>
      <div className="flex flex-col gap-2">
        <div aria-hidden="true" className="grid grid-cols-7 justify-items-center border-b border-ink pb-2">
          {WEEKDAYS.map((w) => (
            <span key={w} className="text-body text-secondary">
              {w}
            </span>
          ))}
        </div>
        <table className="w-full table-fixed border-collapse">
          <caption className="sr-only">{monthTitle(today)}</caption>
          <thead className="sr-only">
            <tr>
              {WEEKDAYS.map((w) => (
                <th key={w} scope="col">
                  {w}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week.find(Boolean) ?? ""}>
                {week.map((d, i) => (
                  <td key={d ?? `empty-${i}`} className="p-0 align-top">
                    {d && (
                      <div className="flex justify-center py-2">
                        <Day date={d} today={today} mark={marks.get(d)} withWeekday={false} />
                      </div>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
