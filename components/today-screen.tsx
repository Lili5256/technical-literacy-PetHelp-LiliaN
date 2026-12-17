import { Button } from "@/components/ui/button";
import { DoseCardSkeleton } from "@/components/dose-card-skeleton";
import { ErrorMessage } from "@/components/error-message";
import { TabBar } from "@/components/tab-bar";
import { TodayDoses } from "@/components/today-doses";
import { getTodayDoses, mockCourse } from "@/lib/mock-today";
import type { TodayState } from "@/lib/today-state";

const dateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" });

function formatDate(date: Date): string {
  // "17 декабря 2026 г." -> "17 декабря 2026"
  return dateFormat.format(date).replace(/\s*г\.$/, "");
}

function DosesPanel({ state }: { state: TodayState }) {
  switch (state) {
    case "loading":
      return (
        <div aria-busy="true" className="flex flex-col gap-2">
          <p className="sr-only">Загружаем приёмы</p>
          <DoseCardSkeleton />
          <DoseCardSkeleton />
          <DoseCardSkeleton />
        </div>
      );
    case "empty":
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
    case "error":
      return (
        <ErrorMessage
          tone="danger"
          title="Не получилось загрузить приёмы"
          description="Проверьте соединение и попробуйте ещё раз."
          action={
            <Button asChild>
              <a href="/today">Повторить</a>
            </Button>
          }
        />
      );
    default:
      return <TodayDoses doses={getTodayDoses()} />;
  }
}

// "Today" screen after the Figma frame «Сегодня» (11:364), limited to PRODUCT.md scope.
export function TodayScreen({ state, today = new Date() }: { state: TodayState; today?: Date }) {
  const course = mockCourse;
  return (
    <>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pt-8 sm:px-6">
        <section aria-label="Питомец" className="flex flex-col gap-4 rounded-card bg-muted p-4 text-ink">
          <div className="flex min-w-0 items-center gap-4">
            <span
              aria-hidden="true"
              className="flex size-22 shrink-0 items-center justify-center rounded-pill bg-primary font-display text-heading"
            >
              {course.petName.slice(0, 1)}
            </span>
            <p className="min-w-0 truncate font-display text-heading-s sm:text-display">{course.petName}</p>
          </div>
          <div aria-hidden="true" className="h-px bg-secondary" />
          <p className="truncate font-mono text-mono text-secondary">{course.petSpecies}</p>
        </section>

        <header className="flex min-w-0 flex-col gap-2">
          <h1 className="truncate text-title font-bold text-surface">{course.courseTitle}</h1>
          <p className="text-body text-on-canvas-muted">
            День {course.courseDay} из {course.courseDays}
          </p>
          <p className="font-display text-label text-surface">
            <time dateTime={today.toISOString().slice(0, 10)}>{formatDate(today)}</time>
          </p>
        </header>

        <section aria-labelledby="doses-title" className="flex flex-col gap-4 rounded-card bg-muted p-4 text-ink">
          <h2 id="doses-title" className="text-caption font-semibold">
            Приём лекарств
          </h2>
          <DosesPanel state={state} />
        </section>

        {/* Keeps the last block clear of the fixed tab bar. */}
        <div aria-hidden="true" className="h-32 shrink-0" />
      </main>
      <TabBar active="today" />
    </>
  );
}
