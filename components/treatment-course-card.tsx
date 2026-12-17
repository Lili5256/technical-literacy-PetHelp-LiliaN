import { PetCard } from "@/components/pet-card";
import { ROLE_LABELS, type CourseRole } from "@/lib/course-roles";
import type { TreatmentCourse } from "@/lib/mock-courses";

// Course card: PetCard + yellow course block (Figma «Главная» → «Приём лекарств»). The whole card opens /today.
// role: the current user's role in this course (course_members); omitted when unknown.
export function TreatmentCourseCard({ course, role }: { course: TreatmentCourse; role?: CourseRole }) {
  return (
    <a
      href="/today"
      className="block rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <PetCard name={course.petName} species={course.petSpecies}>
        <div className="flex items-center gap-4 rounded-card bg-accent p-4 text-ink">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h2 className="line-clamp-2 break-words text-title font-bold">{course.courseTitle}</h2>
            {role && <p className="text-caption font-semibold">{ROLE_LABELS[role]}</p>}
            <p className="font-mono text-mono text-accent-ink">
              День {course.courseDay} из {course.courseDays}
            </p>
            <p className="line-clamp-2 break-words text-body">
              Следующий приём {course.nextDose.time} · {course.nextDose.medication}
            </p>
          </div>
          {/* Decorative: the whole card is the link. */}
          <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-surface">
            <svg viewBox="0 0 24 24" fill="none" className="size-6">
              <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>
      </PetCard>
    </a>
  );
}
