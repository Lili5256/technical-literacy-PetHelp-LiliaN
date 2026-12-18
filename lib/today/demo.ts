// Demo data of /today: the header of ?state=loading|empty|error (the database is not queried in demo
// states) and the day of the Figma frame «Сегодня» for tests and the visual check against the frame.
// Matches the seed of the design (supabase/seed.sql, spec 013): Рони 3 years, Муза 1 year, day 2 of 10.
import type { Course } from "@/lib/courses/types";
import type { Pet } from "@/lib/pets/queries";
import { addDays, dayNav, type DayKind } from "@/lib/today/day";
import type { DoseMark, TodayDose } from "@/lib/today/doses";
import type { TodayData } from "@/lib/today/queries";

/** Same day and month, `years` years earlier ("YYYY-MM-DD"); 29.02 → 28.02 in a common year. */
function yearsBefore(today: string, years: number): string {
  const [y, m, d] = today.split("-").map(Number);
  const date = new Date(Date.UTC(y - years, m - 1, d));
  if (date.getUTCMonth() !== m - 1) date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
}

export const DEMO_RONI_ID = "d0000000-0000-4000-8000-000000000001";
export const DEMO_MUSE_ID = "d0000000-0000-4000-8000-000000000002";

export function demoPets(today: string): Pet[] {
  return [
    {
      id: DEMO_RONI_ID,
      name: "Рони",
      species: "dog",
      breed: "Бернский зенненхунд",
      birthDate: yearsBefore(today, 3),
      sex: "male",
    },
    {
      id: DEMO_MUSE_ID,
      name: "Муза",
      species: "cat",
      breed: "Сиамская кошка",
      birthDate: yearsBefore(today, 1),
      sex: "female",
    },
  ];
}

/** Course «Лечение Рони», day 2 of 10 today. */
export function demoCourse(today: string): Course {
  return {
    id: "d0000000-0000-4000-8000-000000000011",
    title: "Лечение Рони",
    petId: DEMO_RONI_ID,
    petName: "Рони",
    petSpecies: "dog",
    petBreed: "Бернский зенненхунд",
    petBirthDate: yearsBefore(today, 3),
    petSex: "male",
    startDate: addDays(today, -1),
    endDate: addDays(today, 8),
    role: "owner",
    medications: [],
  };
}

const taken = (time: string, author: string): DoseMark => ({ status: "taken", time, author, already: true });

/** Doses of the frame «Сегодня» (11:364): five marked, Current «Трамадол 19:00», two upcoming. Doses from the seed. */
export const DEMO_DOSES: TodayDose[] = [
  { id: "d0000000-0000-4000-8000-000000000301", title: "Омепразол", dose: "1 таблетка 20 мг", time: "07:00", mark: taken("07:04", "вы") },
  { id: "d0000000-0000-4000-8000-000000000303", title: "Маропитант", dose: "4,2 мл подкожно", time: "07:30", mark: taken("07:34", "вы") },
  { id: "d0000000-0000-4000-8000-000000000304", title: "Амоксициллин", dose: "250 мг перорально с едой", time: "08:00", mark: taken("08:04", "Анна") },
  { id: "d0000000-0000-4000-8000-000000000306", title: "Кормление 2", dose: "50 гр Royal Canin Gastrointestinal Low Fat", time: "12:00", mark: taken("12:04", "Анна") },
  { id: "d0000000-0000-4000-8000-000000000307", title: "Кормление 3", dose: "50 гр Royal Canin Gastrointestinal Low Fat", time: "16:00", mark: taken("16:04", "вы") },
  { id: "d0000000-0000-4000-8000-000000000308", title: "Трамадол", dose: "1,5 мл подкожно с интервалом 12 часов", time: "19:00", mark: null },
  { id: "d0000000-0000-4000-8000-000000000309", title: "Кормление 4", dose: "50 гр Royal Canin Gastrointestinal Low Fat", time: "19:30", mark: null },
  { id: "d0000000-0000-4000-8000-000000000311", title: "Кормление 5", dose: "50 гр Royal Canin Gastrointestinal Low Fat", time: "22:00", mark: null },
];

/** The whole demo day in the shape of the database result (TodayData of lib/today/queries.ts). */
export function demoTodayData(today: string): TodayData & { course: Course } {
  const course = demoCourse(today);
  return {
    pets: demoPets(today),
    selectedPetId: DEMO_RONI_ID,
    course,
    date: today,
    nav: dayNav(today, course.startDate, course.endDate),
    kind: "today" satisfies DayKind,
    doses: DEMO_DOSES,
  };
}
