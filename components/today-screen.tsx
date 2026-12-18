import { Button } from "@/components/ui/button";
import { DoseCardSkeleton } from "@/components/dose-card-skeleton";
import { ErrorMessage } from "@/components/error-message";
import { PetCard } from "@/components/pet-card";
import { TabBar } from "@/components/tab-bar";
import { TodayDoses } from "@/components/today-doses";
import { courseProgress, moscowNow, progressLabel } from "@/lib/courses/schedule";
import { SPECIES_LABELS, type Course } from "@/lib/courses/types";
import { demoCourse } from "@/lib/today/demo";
import type { TodayDose } from "@/lib/today/doses";
import { MARK_ERROR_MESSAGES } from "@/lib/today/mark-errors";

/** What /today shows: decided by the page from ?state= and the database. */
export type TodayView =
  | { kind: "demo"; state: "loading" | "empty" | "error" }
  | { kind: "live"; course: Course; doses: TodayDose[] }
  | { kind: "no_courses" }
  | { kind: "error"; retryHref: string };

// The day is Moscow's, as taken_on in the database.
const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Moscow",
});

function formatDate(date: Date): string {
  // "17 декабря 2026 г." -> "17 декабря 2026"
  return dateFormat.format(date).replace(/\s*г\.$/, "");
}

function LoadError({ retryHref }: { retryHref: string }) {
  return (
    <ErrorMessage
      tone="danger"
      title="Не получилось загрузить приёмы"
      description="Проверьте соединение и попробуйте ещё раз."
      action={
        <Button asChild>
          <a href={retryHref}>Повторить</a>
        </Button>
      }
    />
  );
}

function NoDoses() {
  return (
    <ErrorMessage
      tone="neutral"
      title="На сегодня приёмов нет"
      description="Добавьте курс или проверьте расписание в «Мои курсы»."
      action={
        <Button asChild>
          <a href="/courses">Мои курсы</a>
        </Button>
      }
    />
  );
}

function DosesPanel({ view, today }: { view: TodayView; today: string }) {
  switch (view.kind) {
    case "demo":
      if (view.state === "loading") {
        return (
          <div aria-busy="true" className="flex flex-col gap-2">
            <p className="sr-only">Загружаем приёмы</p>
            <DoseCardSkeleton />
            <DoseCardSkeleton />
            <DoseCardSkeleton />
          </div>
        );
      }
      return view.state === "empty" ? <NoDoses /> : <LoadError retryHref="/today" />;
    case "error":
      return <LoadError retryHref={view.retryHref} />;
    case "no_courses":
      return (
        <ErrorMessage
          tone="neutral"
          title="Курсов пока нет"
          description="Создайте курс в «Мои курсы» — и его приёмы появятся здесь."
          action={
            <Button asChild>
              <a href="/courses">Мои курсы</a>
            </Button>
          }
        />
      );
    case "live": {
      const { course, doses } = view;
      if (courseProgress(course.startDate, course.endDate, today).kind !== "active") {
        return (
          <ErrorMessage
            tone="neutral"
            title={MARK_ERROR_MESSAGES.inactive}
            description={progressLabel(courseProgress(course.startDate, course.endDate, today), course.startDate)}
            action={
              <Button asChild>
                <a href={`/courses/${course.id}`}>К курсу</a>
              </Button>
            }
          />
        );
      }
      return doses.length === 0 ? <NoDoses /> : <TodayDoses doses={doses} />;
    }
  }
}

function header(view: TodayView, today: string) {
  if (view.kind === "demo") return demoCourse(today);
  if (view.kind !== "live") return null;
  const { course } = view;
  return {
    petName: course.petName,
    petSpecies: SPECIES_LABELS[course.petSpecies],
    petBreed: course.petBreed,
    petBirthDate: course.petBirthDate,
    petSex: course.petSex,
    title: course.title,
    progress: progressLabel(courseProgress(course.startDate, course.endDate, today), course.startDate),
  };
}

// "Today" screen after the Figma frame «Сегодня» (11:364), limited to PRODUCT.md scope.
export function TodayScreen({ view, now = new Date() }: { view: TodayView; now?: Date }) {
  const today = moscowNow(now).date;
  const head = header(view, today);
  return (
    <>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pt-8 sm:px-6">
        {head && (
          <PetCard
            name={head.petName}
            species={head.petSpecies}
            breed={head.petBreed}
            birthDate={head.petBirthDate}
            sex={head.petSex}
            today={today}
          />
        )}

        <header className="flex min-w-0 flex-col gap-2">
          <h1 className="truncate text-title font-bold text-surface">{head ? head.title : "Сегодня"}</h1>
          {head && <p className="text-body text-on-canvas-muted">{head.progress}</p>}
          <p className="font-display text-label text-surface">
            <time dateTime={today}>{formatDate(now)}</time>
          </p>
        </header>

        <section aria-labelledby="doses-title" className="flex flex-col gap-4 rounded-card bg-muted p-4 text-ink">
          <h2 id="doses-title" className="text-caption font-semibold">
            Приём лекарств
          </h2>
          <DosesPanel view={view} today={today} />
        </section>

        {/* Keeps the last block clear of the fixed tab bar. */}
        <div aria-hidden="true" className="h-32 shrink-0" />
      </main>
      <TabBar active="today" />
    </>
  );
}
