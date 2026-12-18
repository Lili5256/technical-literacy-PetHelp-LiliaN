// Reads of the home screen through the server Supabase client (user's session, RLS applies).
import { listMyCourses } from "@/lib/courses/queries";
import { courseProgress, moscowNow } from "@/lib/courses/schedule";
import type { Course } from "@/lib/courses/types";
import type { CalendarCourse } from "@/lib/home/calendar";
import { canAddCourse, medicalCards, type HomeTreatment, type MedicalCard } from "@/lib/home/home";
import { listMyPets, type Pet } from "@/lib/pets/queries";
import { getTodayView, pickDefaultCourse } from "@/lib/today/queries";

export interface HomeData {
  pets: Pet[];
  /** null — the user has no pets. */
  selectedPetId: string | null;
  /** «+» and «Новый курс»: the selected pet is the user's own. */
  canAdd: boolean;
  cards: MedicalCard[];
  calendar: CalendarCourse[];
  /** Course of the yellow card and the preferred course of the calendar. */
  defaultCourseId: string | null;
  treatment: HomeTreatment;
}

export type HomeResult = { status: "ok"; data: HomeData } | { status: "not_found" } | { status: "error" };

const hasPlan = (c: Course) => c.medications.length > 0;

/**
 * Data of /. Pet: ?pet= if given; otherwise the pet of the default course of «Today» (a course with a plan
 * running today, then the nearest upcoming, then the last finished); otherwise the first pet.
 * Today's doses are read only when the pet's default course runs today.
 */
export async function getHomeView(query: { petId?: string }, userId: string, now: Date): Promise<HomeResult> {
  const today = moscowNow(now).date;
  const pets = await listMyPets();
  if (!pets) return { status: "error" };
  if (query.petId !== undefined && !pets.some((p) => p.id === query.petId)) return { status: "not_found" };
  const list = await listMyCourses(userId);
  if (!list.ok) return { status: "error" };

  const planned = list.courses.filter(hasPlan);
  const fallbackCourse = planned.find((c) => c.id === pickDefaultCourse(planned, today));
  const petId = query.petId ?? fallbackCourse?.petId ?? pets[0]?.id ?? null;
  const pet = pets.find((p) => p.id === petId) ?? null;
  const courses = list.courses.filter((c) => c.petId === petId);
  const petPlanned = courses.filter(hasPlan);
  const defaultCourse = petPlanned.find((c) => c.id === pickDefaultCourse(petPlanned, today)) ?? null;

  const base = {
    pets,
    selectedPetId: petId,
    canAdd: canAddCourse(pet, userId),
    cards: medicalCards(courses),
    calendar: courses.map((c) => ({
      id: c.id,
      startDate: c.startDate,
      endDate: c.endDate,
      visitDate: c.visitDate ?? null,
      hasPlan: hasPlan(c),
    })),
    defaultCourseId: defaultCourse?.id ?? null,
  };

  const progress = defaultCourse ? courseProgress(defaultCourse.startDate, defaultCourse.endDate, today) : null;
  if (!defaultCourse || !progress || progress.kind === "finished") {
    return { status: "ok", data: { ...base, treatment: { kind: "none" } } };
  }
  if (progress.kind === "upcoming") {
    const treatment: HomeTreatment = { kind: "upcoming", courseId: defaultCourse.id, startDate: defaultCourse.startDate };
    return { status: "ok", data: { ...base, treatment } };
  }

  const day = await getTodayView({ courseId: defaultCourse.id, date: today }, userId, now);
  if (day.status !== "ok") return { status: "error" };
  const treatment: HomeTreatment = {
    kind: "active",
    courseId: defaultCourse.id,
    day: progress.day,
    total: progress.total,
    doses: day.data.doses,
  };
  return { status: "ok", data: { ...base, treatment } };
}
