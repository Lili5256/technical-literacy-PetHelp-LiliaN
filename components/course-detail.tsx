import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { PetCard } from "@/components/pet-card";
import { ROLE_LABELS } from "@/lib/course-roles";
import { courseProgress, fullDate, moscowNow, progressLabel } from "@/lib/courses/schedule";
import { SPECIES_LABELS, type Course } from "@/lib/courses/types";

// Course page: pet + course block, medications by time, actions.
// ownerActions («Изменить», «Удалить») are passed by the page only for the owner.
export function CourseDetail({ course, now, ownerActions }: { course: Course; now: Date; ownerActions?: ReactNode }) {
  const progress = courseProgress(course.startDate, course.endDate, moscowNow(now).date);
  return (
    <div className="flex flex-col gap-6">
      <PetCard
        name={course.petName}
        species={SPECIES_LABELS[course.petSpecies]}
        breed={course.petBreed}
        birthDate={course.petBirthDate}
        sex={course.petSex}
        today={moscowNow(now).date}
      >
        <div className="flex min-w-0 flex-col gap-2 rounded-card bg-accent p-4 text-ink">
          <h1 className="line-clamp-2 break-words text-title font-bold">{course.title}</h1>
          <p className="text-caption font-semibold">{ROLE_LABELS[course.role]}</p>
          <p className="font-mono text-mono text-accent-ink">{progressLabel(progress, course.startDate)}</p>
          <p className="text-body">
            {fullDate(course.startDate)} — {fullDate(course.endDate)}
          </p>
        </div>
      </PetCard>

      <section aria-labelledby="medications-title" className="flex flex-col gap-4 rounded-card bg-muted p-4 text-ink">
        <h2 id="medications-title" className="text-caption font-semibold">
          Препараты
        </h2>
        <ul className="flex flex-col gap-2">
          {course.medications.map((m) => (
            <li key={m.id} className="flex min-w-0 items-start gap-4 rounded-card border border-line bg-surface p-4">
              <span className="shrink-0 font-display text-label">{m.doseTime}</span>
              <span className="flex min-w-0 flex-col gap-2">
                <span className="break-words text-body font-bold">{m.name}</span>
                <span className="break-words font-mono text-mono text-info-ink">{m.dose}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-4">
        <Button asChild>
          <Link href={`/today?course=${course.id}`}>Сегодня</Link>
        </Button>
        {ownerActions}
      </div>
    </div>
  );
}
