// Calendar of the home screen (frames «Главная» 8:403 — week, 11:111 — month). Dates are "YYYY-MM-DD",
// weeks start on Monday. Pure functions, unit-tested.
import { addDays } from "@/lib/today/day";

export const WEEKDAYS = ["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"] as const;

const WEEKDAY_NAMES = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"];
const MONTHS = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
const MONTHS_GENITIVE = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

function parts(date: string): { y: number; m: number; d: number } {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m, d };
}

/** 0 — Monday … 6 — Sunday. */
export function weekdayIndex(date: string): number {
  const { y, m, d } = parts(date);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** Monday to Sunday of the week that holds the date. */
export function weekDays(date: string): string[] {
  const monday = addDays(date, -weekdayIndex(date));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Weeks of the date's month, Monday first; days of other months are null. */
export function monthGrid(date: string): (string | null)[][] {
  const { y, m } = parts(date);
  const first = `${y}-${String(m).padStart(2, "0")}-01`;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: weekdayIndex(first) }, () => null);
  for (let i = 0; i < days; i++) cells.push(addDays(first, i));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** «Четверг, 10 декабря». */
export function weekTitle(date: string): string {
  const { m, d } = parts(date);
  return `${WEEKDAY_NAMES[weekdayIndex(date)]}, ${d} ${MONTHS_GENITIVE[m - 1]}`;
}

/** «Декабрь». */
export function monthTitle(date: string): string {
  return MONTHS[parts(date).m - 1];
}

/** «10» — the number of the day without a leading zero. */
export function dayNumber(date: string): string {
  return String(parts(date).d);
}

/** «Четверг, 10 декабря» — the accessible name of a day cell. */
export const dayName = weekTitle;

export interface CalendarCourse {
  id: string;
  startDate: string;
  endDate: string;
  /** courses.visit_date or null. */
  visitDate: string | null;
  /** The course has a plan (medications): only then its days are course days. */
  hasPlan: boolean;
}

export interface DayMark {
  /** Course to open on «Today» for this day; null — not a course day. */
  courseId: string | null;
  /** A vet visit on this day (medical card). */
  visit: boolean;
}

/**
 * Dots of the calendar for the given days: a course day (a course with a plan covers it) and a visit day.
 * When several courses cover a day, the preferred one (the default course of the pet) wins, then the latest start.
 */
export function calendarMarks(days: string[], courses: CalendarCourse[], preferredId?: string): Map<string, DayMark> {
  const planned = courses
    .filter((c) => c.hasPlan)
    .sort((a, b) => Number(b.id === preferredId) - Number(a.id === preferredId) || b.startDate.localeCompare(a.startDate));
  const marks = new Map<string, DayMark>();
  for (const day of days) {
    const course = planned.find((c) => c.startDate <= day && day <= c.endDate);
    marks.set(day, { courseId: course?.id ?? null, visit: courses.some((c) => c.visitDate === day) });
  }
  return marks;
}

/** «20 декабря». */
export function dayMonth(date: string): string {
  const { m, d } = parts(date);
  return `${d} ${MONTHS_GENITIVE[m - 1]}`;
}
