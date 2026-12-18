// Demo data of the home screen: the frames «Главная» (8:403, 11:111) for tests and the visual check.
// Matches the seed of the design (spec 013): Рони's course from yesterday for 10 days (day 2 of 10),
// the visit the day before yesterday, three past visits; Муза has no course.
import { canAddCourse, medicalCards, type HomeTreatment } from "@/lib/home/home";
import type { HomeData } from "@/lib/home/queries";
import { addDays } from "@/lib/today/day";
import { DEMO_DOSES, DEMO_OWNER_ID, DEMO_RONI_ID, demoCourse, demoPets } from "@/lib/today/demo";

const PAST_VISITS = [
  { id: "d0000000-0000-4000-8000-000000000021", date: "2025-09-28" },
  { id: "d0000000-0000-4000-8000-000000000022", date: "2025-06-15" },
  { id: "d0000000-0000-4000-8000-000000000023", date: "2024-05-24" },
];

/** The demo home of Рони as seen by `userId` (the owner by default; another id — a helper). */
export function demoHomeData(today: string, userId: string = DEMO_OWNER_ID): HomeData {
  const pets = demoPets(today);
  const course = demoCourse(today);
  const visit = addDays(today, -2);
  const courses = [
    { id: course.id, title: course.title, startDate: course.startDate, endDate: course.endDate, visitDate: visit, hasPlan: true },
    ...PAST_VISITS.map((v) => ({
      id: v.id,
      title: "Приём у ветеринара",
      startDate: v.date,
      endDate: v.date,
      visitDate: v.date,
      hasPlan: false,
    })),
  ];
  const treatment: HomeTreatment = { kind: "active", courseId: course.id, day: 2, total: 10, doses: DEMO_DOSES };
  return {
    pets,
    selectedPetId: DEMO_RONI_ID,
    canAdd: canAddCourse(pets[0], userId),
    cards: medicalCards(courses),
    calendar: courses.map(({ title: _title, ...c }) => c),
    defaultCourseId: course.id,
    treatment,
  };
}
