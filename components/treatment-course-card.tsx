import { PetCard } from "@/components/pet-card";
import { ROLE_LABELS } from "@/lib/course-roles";
import { courseProgress, moscowNow, nextDoseLabel, progressLabel } from "@/lib/courses/schedule";
import { SPECIES_LABELS, type Course } from "@/lib/courses/types";

// Course card: PetCard + yellow course block (Figma «Главная» → «Приём лекарств»). The whole card opens the course.
export function TreatmentCourseCard({ course, now }: { course: Course; now: Date }) {
  const progress = courseProgress(course.startDate, course.endDate, moscowNow(now).date);
  const nextDose = nextDoseLabel(course.medications, course.startDate, course.endDate, now);
  return (
    <a
      href={`/courses/${course.id}`}
      className="block rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <PetCard
        name={course.petName}
        species={SPECIES_LABELS[course.petSpecies]}
        breed={course.petBreed}
        birthDate={course.petBirthDate}
        sex={course.petSex}
        today={moscowNow(now).date}
      >
        <div className="flex items-center gap-4 rounded-card bg-accent p-4 text-ink">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h2 className="line-clamp-2 break-words text-title font-bold">{course.title}</h2>
            <p className="text-caption font-semibold">{ROLE_LABELS[course.role]}</p>
            <p className="font-mono text-mono text-accent-ink">{progressLabel(progress, course.startDate)}</p>
            {nextDose && <p className="line-clamp-2 break-words text-body">{nextDose}</p>}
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
