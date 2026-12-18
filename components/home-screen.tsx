import Link from "next/link";
import type { ReactNode } from "react";
import { ErrorMessage } from "@/components/error-message";
import { CalendarBlock } from "@/components/calendar-block";
import { HomeCalendar } from "@/components/home-calendar";
import { ArrowCircle, HealthCard, MedsCard } from "@/components/home-treatment";
import { PlusIcon } from "@/components/icons";
import { PetCarousel } from "@/components/pet-carousel";
import { ScreenTransition } from "@/components/screen-transition";
import { TabBar } from "@/components/tab-bar";
import { Button } from "@/components/ui/button";
import { moscowNow } from "@/lib/courses/schedule";
import { SPECIES_LABELS } from "@/lib/courses/types";
import { homeHref, type CalendarView, type MedicalCard } from "@/lib/home/home";
import type { HomeData } from "@/lib/home/queries";
import type { Pet } from "@/lib/pets/queries";
import { todayHref } from "@/lib/today/links";

export const NEW_COURSE_HREF = "/courses/new";

/** What / shows: decided by the page from ?state= and the database. */
export type HomeView =
  | { kind: "live"; data: HomeData; calendar: CalendarView }
  | { kind: "empty" }
  | { kind: "error"; retryHref: string };

function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <ScreenTransition>
        <main className="mx-auto flex w-full max-w-xl flex-col gap-4 overflow-x-clip px-4 pt-8 sm:px-6">
          <h1 className="sr-only">Главная</h1>
          {children}
          {/* Keeps the last block clear of the fixed tab bar. */}
          <div aria-hidden="true" className="h-32 shrink-0" />
        </main>
      </ScreenTransition>
      <TabBar active="home" />
    </>
  );
}

/**
 * Pets of the carousel: the selected one first (visible without scrolling), each selects itself on /.
 * Without ?calendar=: the switch changes the view on the page only, so a server-made link could be stale.
 */
function carouselPets(pets: Pet[], selectedId: string | null) {
  const ordered = [...pets.filter((p) => p.id === selectedId), ...pets.filter((p) => p.id !== selectedId)];
  return ordered.map((p) => ({
    id: p.id,
    name: p.name,
    species: SPECIES_LABELS[p.species],
    breed: p.breed,
    birthDate: p.birthDate,
    sex: p.sex,
    href: homeHref({ pet: p.id }),
    selected: p.id === selectedId,
  }));
}

/** «Медицинская карта»: cards 133 × 149 of the pet's courses by visit date, newest left; scrolls to the screen edge. */
function MedicalCards({ cards }: { cards: MedicalCard[] }) {
  return (
    <section aria-labelledby="medical-title" className="flex flex-col gap-2">
      <h2 id="medical-title" className="font-display text-label text-surface">
        Медицинская карта
      </h2>
      {cards.length === 0 ? (
        <p className="text-body text-on-canvas-muted">Приёмов у врача пока нет.</p>
      ) : (
        <ul
          aria-label="Приёмы у врача"
          tabIndex={0}
          className="-mr-4 flex snap-x gap-2 overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:outline-primary sm:-mr-6"
        >
          {cards.map((c) => (
            <li key={c.courseId} className="shrink-0 snap-start">
              <article className="flex h-37 w-33 flex-col justify-between rounded-card bg-neutral p-2 text-ink">
                {/* The arrow opens the visit sheet in 018b. */}
                <div className="flex justify-end">
                  <ArrowCircle label="Открыть приём" />
                </div>
                <div className="flex flex-col px-2 pb-2 text-body">
                  <time dateTime={c.date}>{c.label}</time>
                  <span>Ветеринар</span>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** «Сканировать выписку» — a stub (DESIGN.md); «+» creates a course, only for the owner of the pet. */
function ScanStrip({ canAdd }: { canAdd: boolean }) {
  return (
    <div className="flex min-h-16 items-center justify-between gap-2 rounded-card bg-primary pr-2 pl-4 text-ink">
      <p className="font-display text-label">Сканировать выписку</p>
      {canAdd && (
        <Link
          href={NEW_COURSE_HREF}
          aria-label="Новый курс"
          className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-surface hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface"
        >
          <PlusIcon />
        </Link>
      )}
    </div>
  );
}

function LoadError({ retryHref }: { retryHref: string }) {
  return (
    <ErrorMessage
      tone="danger"
      title="Не получилось загрузить главную"
      description="Проверьте соединение и попробуйте ещё раз."
      action={
        <Button asChild>
          <Link href={retryHref}>Повторить</Link>
        </Button>
      }
    />
  );
}

// Home screen after the Figma frames «Главная» (8:403, week) and «Главная 2» (11:111, ?calendar=month).
export function HomeScreen({ view, now = new Date() }: { view: HomeView; now?: Date }) {
  if (view.kind === "error") {
    return (
      <Shell>
        <LoadError retryHref={view.retryHref} />
      </Shell>
    );
  }
  if (view.kind === "empty") {
    return (
      <Shell>
        <ErrorMessage
          tone="neutral"
          title="Питомцев пока нет"
          description="Создайте курс по назначению врача — питомец появится вместе с ним."
          action={
            <Button asChild>
              <Link href={NEW_COURSE_HREF}>Новый курс</Link>
            </Button>
          }
        />
      </Shell>
    );
  }

  const { data, calendar } = view;
  const today = moscowNow(now).date;
  const petId = data.selectedPetId ?? undefined;
  const calendarProps = { today, courses: data.calendar, preferredCourseId: data.defaultCourseId ?? undefined };
  return (
    <Shell>
      <div className="-mr-4 sm:-mr-6">
        <PetCarousel pets={carouselPets(data.pets, data.selectedPetId)} today={today} />
      </div>
      <MedicalCards cards={data.cards} />
      <ScanStrip canAdd={data.canAdd} />
      <CalendarBlock
        initial={calendar}
        weekHref={homeHref({ pet: petId })}
        monthHref={homeHref({ pet: petId, calendar: "month" })}
        week={<HomeCalendar view="week" {...calendarProps} />}
        month={<HomeCalendar view="month" {...calendarProps} />}
      >
        <HealthCard />
        <MedsCard
          treatment={data.treatment}
          todayHref={todayHref({ pet: petId })}
          newCourseHref={data.canAdd ? NEW_COURSE_HREF : null}
        />
      </CalendarBlock>
    </Shell>
  );
}
