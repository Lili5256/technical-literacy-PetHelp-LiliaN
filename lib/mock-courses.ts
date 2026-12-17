// Mock data for the "My courses" screen. No Supabase yet.

export interface TreatmentCourse {
  id: string;
  petName: string;
  petSpecies: string;
  courseTitle: string;
  /** Current day of the course, 1-based. */
  courseDay: number;
  courseDays: number;
  /** Nearest dose today: time "HH:MM" and medication. */
  nextDose: { time: string; medication: string };
}

export const mockCourses: TreatmentCourse[] = [
  {
    id: "course-barsik",
    petName: "Барсик",
    petSpecies: "Кот",
    courseTitle: "Лечение Барсика",
    courseDay: 2,
    courseDays: 10,
    nextDose: { time: "14:00", medication: "Мелоксидил" },
  },
  {
    id: "course-roni",
    petName: "Рони",
    petSpecies: "Собака",
    courseTitle: "Лечение Рони",
    courseDay: 5,
    courseDays: 14,
    nextDose: { time: "19:00", medication: "Трамадол" },
  },
];
