// Home screen rules (frames 8:403, 11:111): medical card, the «+» of the owner, the next dose, addresses.
// Pure functions, unit-tested.
import { currentDoseId, type TodayDose } from "@/lib/today/doses";

export type CalendarView = "week" | "month";

export interface HomeLinkQuery {
  pet?: string;
  calendar?: CalendarView;
}

/** "/?pet=…&calendar=month"; the week is the default and is left out. */
export function homeHref(query: HomeLinkQuery): string {
  const params = new URLSearchParams();
  if (query.pet) params.set("pet", query.pet);
  if (query.calendar === "month") params.set("calendar", "month");
  const search = params.toString();
  return search ? `/?${search}` : "/";
}

export function parseCalendarView(value: unknown): CalendarView {
  return value === "month" ? "month" : "week";
}

export interface MedicalCardCourse {
  id: string;
  title: string;
  startDate: string;
  visitDate?: string | null;
}

export interface MedicalCard {
  courseId: string;
  /** "YYYY-MM-DD": the visit date, or the course start when the visit date is not filled in. */
  date: string;
  /** «08.12.26». */
  label: string;
}

/** "2026-12-08" -> "08.12.26". */
export function cardDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  return `${d}.${m}.${y.slice(2)}`;
}

/** Medical card of a pet: its courses by visit date, newest first (left), then by title. */
export function medicalCards(courses: MedicalCardCourse[]): MedicalCard[] {
  return courses
    .map((c) => ({ id: c.id, title: c.title, date: c.visitDate ?? c.startDate }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title))
    .map((c) => ({ courseId: c.id, date: c.date, label: cardDate(c.date) }));
}

/** «+» on «Сканировать выписку» and «Новый курс»: only for the owner of the pet (a helper cannot add courses). */
export function canAddCourse(pet: { ownerId: string } | null | undefined, userId: string): boolean {
  return pet != null && pet.ownerId === userId;
}

/** The next dose of today: the first one by time without a mark (the Current card of «Today»); null — all marked. */
export function nextDose<T extends Pick<TodayDose, "id" | "time" | "mark">>(doses: T[]): T | null {
  const id = currentDoseId(doses.map((d) => ({ id: d.id, time: d.time, taken: d.mark !== null })));
  return doses.find((d) => d.id === id) ?? null;
}

/** What the yellow card «Приём лекарств» shows. */
export type HomeTreatment =
  /** A course runs today: day N of M and today's doses with their marks. */
  | { kind: "active"; courseId: string; day: number; total: number; doses: TodayDose[] }
  /** The course has not started yet. */
  | { kind: "upcoming"; courseId: string; startDate: string }
  /** No course with a plan, or only finished ones. */
  | { kind: "none" };
