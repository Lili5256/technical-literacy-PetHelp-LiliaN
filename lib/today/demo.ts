// Demo data of /today: the header of ?state=loading|empty|error (the database is not queried in demo
// states) and the day of the Figma frame «Сегодня» for tests and the visual check against the frame.
// Matches the seed of the design (supabase/seed.sql, spec 013): Рони 3 years, Муза 1 year, day 2 of 10.
import type { Course, Medication } from "@/lib/courses/types";
import type { Pet } from "@/lib/pets/queries";
import { addDays, dayNav, type DayKind } from "@/lib/today/day";
import type { DoseMark, TodayDose } from "@/lib/today/doses";
import type { TodayData } from "@/lib/today/queries";
import type { CoursePlan } from "@/lib/today/plan";

/** Same day and month, `years` years earlier ("YYYY-MM-DD"); 29.02 → 28.02 in a common year. */
function yearsBefore(today: string, years: number): string {
  const [y, m, d] = today.split("-").map(Number);
  const date = new Date(Date.UTC(y - years, m - 1, d));
  if (date.getUTCMonth() !== m - 1) date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
}

export const DEMO_RONI_ID = "d0000000-0000-4000-8000-000000000001";
export const DEMO_MUSE_ID = "d0000000-0000-4000-8000-000000000002";
/** Owner of the demo pets (not a real profile): the demo screens are seen as by the owner. */
export const DEMO_OWNER_ID = "d0000000-0000-4000-8000-0000000000aa";

export function demoPets(today: string): Pet[] {
  return [
    {
      id: DEMO_RONI_ID,
      name: "Рони",
      species: "dog",
      breed: "Бернский зенненхунд",
      birthDate: yearsBefore(today, 3),
      sex: "male",
      ownerId: DEMO_OWNER_ID,
    },
    {
      id: DEMO_MUSE_ID,
      name: "Муза",
      species: "cat",
      breed: "Сиамская кошка",
      birthDate: yearsBefore(today, 1),
      sex: "female",
      ownerId: DEMO_OWNER_ID,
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

const FOOD = "Royal Canin Gastrointestinal Low Fat";

type DemoRow = [id: number, name: string, dose: string, time: string, kind: "medication" | "feeding", note: string | null];

const medication = ([id, name, dose, doseTime, kind, note]: DemoRow): Medication => ({
  id: `d0000000-0000-4000-8000-000000000${id}`,
  name,
  dose,
  doseTime,
  kind,
  note,
});

/** Plan and recommendations of «Лечение Рони» — the same rows as supabase/seed.sql (spec 013). */
export const DEMO_PLAN: CoursePlan = {
  description:
    "Назначено амбулаторное лечение сроком на 10 дней с учетом стабильного состояния пациента и возможности качественного ухода владельцем в домашних условиях.",
  stages: [
    {
      id: "d0000000-0000-4000-8000-000000000021",
      dayFrom: 1,
      dayTo: 3,
      note: null,
      medications: (
        [
          [301, "Омепразол", "1 таблетка 20 мг", "07:00", "medication", null],
          [302, "Трамадол", "1,5 мл подкожно", "07:00", "medication", "с интервалом 12 часов"],
          [303, "Маропитант", "4,2 мл подкожно", "07:30", "medication", null],
          [304, "Амоксициллин", "250 мг перорально", "08:00", "medication", "с едой"],
          [305, FOOD, "50 гр", "08:00", "feeding", null],
          [306, FOOD, "50 гр", "12:00", "feeding", null],
          [307, FOOD, "50 гр", "16:00", "feeding", null],
          [308, "Трамадол", "1,5 мл подкожно", "19:00", "medication", "с интервалом 12 часов"],
          [309, FOOD, "50 гр", "19:30", "feeding", null],
          [310, "Амоксициллин", "250 мг перорально", "20:00", "medication", "с едой"],
          [311, FOOD, "50 гр", "22:00", "feeding", null],
          [312, FOOD, "50 гр", "23:30", "feeding", null],
        ] satisfies DemoRow[]
      ).map(medication),
    },
    {
      id: "d0000000-0000-4000-8000-000000000022",
      dayFrom: 4,
      dayTo: 6,
      note: "При отсутствии рвоты и появлении аппетита отменить противорвотные и обезболивающие препараты.",
      medications: (
        [
          [321, "Адеметионин", "400 мг перорально", "06:30", "medication", "натощак"],
          [322, "Омепразол", "1 таблетка 20 мг", "07:00", "medication", null],
          [323, "Амоксициллин", "250 мг перорально", "08:00", "medication", "с едой"],
          [324, FOOD, "100 гр", "08:00", "feeding", null],
          [325, FOOD, "100 гр", "12:00", "feeding", null],
          [326, FOOD, "100 гр", "16:00", "feeding", null],
          [327, FOOD, "100 гр", "19:30", "feeding", null],
          [328, "Амоксициллин", "250 мг перорально", "20:00", "medication", "с едой"],
          [329, FOOD, "100 гр", "22:00", "feeding", null],
        ] satisfies DemoRow[]
      ).map(medication),
    },
    {
      id: "d0000000-0000-4000-8000-000000000023",
      dayFrom: 7,
      dayTo: 10,
      note: null,
      medications: (
        [
          [331, "Адеметионин", "400 мг перорально", "06:30", "medication", "натощак"],
          [332, "Омепразол", "1 таблетка 20 мг", "07:00", "medication", null],
          [333, "FortiFlora", "1 пакетик", "08:00", "medication", "в корм"],
          [334, FOOD, "150 гр", "08:00", "feeding", null],
          [335, FOOD, "150 гр", "14:00", "feeding", null],
          [336, FOOD, "150 гр", "20:00", "feeding", null],
        ] satisfies DemoRow[]
      ).map(medication),
    },
  ],
  recommendations:
    "Строгое соблюдение диеты с низким содержанием жиров (менее 10% сухого вещества) минимум в течение 3-4 недель с последующим постепенным переходом на обычный рацион под контролем состояния. Категорический запрет на угощения со стола, жирные продукты, молочную продукцию. Обеспечить свободный доступ к свежей воде, контролировать потребление жидкости. Ограничить физическую нагрузку, прогулки только на поводке для отправления естественных надобностей. Ежедневный мониторинг аппетита, частоты рвоты, характера стула и общего состояния.",
  warningSigns:
    "При возобновлении рвоты, появлении крови в стуле или рвотных массах, отказе от воды более 12 часов, повышении температуры тела выше 39,5°C или резком ухудшении общего состояния необходимо немедленно обратиться в ветеринарную клинику.",
  followUp:
    "Контрольный осмотр назначен на 10-й день лечения для оценки динамики. Повторное биохимическое исследование крови с определением уровня триглицеридов рекомендовано через 30 дней для контроля метаболических показателей.",
};
