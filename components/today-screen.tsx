import Link from "next/link";
import { BackButton } from "@/components/back-button";
import { DayNav } from "@/components/day-nav";
import { DoseCardSkeleton } from "@/components/dose-card-skeleton";
import { ErrorMessage } from "@/components/error-message";
import { PetCarousel } from "@/components/pet-carousel";
import { PlanSheet, type SheetPlan } from "@/components/plan-sheet";
import { RecommendationsSheet } from "@/components/recommendations-sheet";
import { SheetLink } from "@/components/sheet-link";
import { ScreenTransition } from "@/components/screen-transition";
import { TabBar } from "@/components/tab-bar";
import { TodayDoses } from "@/components/today-doses";
import { Button } from "@/components/ui/button";
import { courseProgress, moscowNow, progressLabel } from "@/lib/courses/schedule";
import { SPECIES_LABELS } from "@/lib/courses/types";
import type { Pet } from "@/lib/pets/queries";
import { demoTodayData } from "@/lib/today/demo";
import { homeHref } from "@/lib/home/home";
import { todayHref, type TodayLinkQuery } from "@/lib/today/links";
import type { TodayData } from "@/lib/today/queries";

/** Sheets of /today (?sheet=plan|recommendations): links and the plan, read only while one of them is open. */
export interface TodaySheets {
  open: "plan" | "recommendations" | null;
  planHref: string;
  recommendationsHref: string;
  closeHref: string;
  plan: SheetPlan;
}

/** What /today shows: decided by the page from ?state= and the database. */
export type TodayView =
  | { kind: "demo"; state: "loading" | "empty" | "error" }
  /** query — the parameters of the current address (course, pet, date) for the links of the screen. */
  | { kind: "live"; data: TodayData; stackOpen: boolean; query: TodayLinkQuery; sheets: TodaySheets }
  | { kind: "error"; retryHref: string };

function LoadError({ retryHref }: { retryHref: string }) {
  return (
    <ErrorMessage
      tone="danger"
      title="Не получилось загрузить приёмы"
      description="Проверьте соединение и попробуйте ещё раз."
      action={
        <Button asChild>
          <Link href={retryHref}>Повторить</Link>
        </Button>
      }
    />
  );
}

const noDoses = (
  <ErrorMessage tone="neutral" title="На этот день приёмов нет" description="В плане лечения на этот день ничего не назначено." />
);

function NewCourse({ title, description }: { title: string; description: string }) {
  return (
    <ErrorMessage
      tone="neutral"
      title={title}
      description={description}
      action={
        <Button asChild>
          <Link href="/courses/new">Новый курс</Link>
        </Button>
      }
    />
  );
}

/** Pets of the carousel: the selected one first (it is visible without scrolling), each links to its day. */
function carouselPets(pets: Pet[], selectedId: string | null) {
  const ordered = [...pets.filter((p) => p.id === selectedId), ...pets.filter((p) => p.id !== selectedId)];
  return ordered.map((p) => ({
    id: p.id,
    name: p.name,
    species: SPECIES_LABELS[p.species],
    breed: p.breed,
    birthDate: p.birthDate,
    sex: p.sex,
    href: todayHref({ pet: p.id }),
    selected: p.id === selectedId,
  }));
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <section aria-labelledby="doses-title" className="flex flex-col gap-2 rounded-card bg-muted p-2 pb-6 text-ink">
      <h2 id="doses-title" className="px-4 pt-2 font-display text-label-s">
        Приём лекарств
      </h2>
      {children}
    </section>
  );
}

/** Back button and the pet carousel: 8 apart, as in the frame. The carousel runs to the right screen edge. */
function Top({ carousel, petId }: { carousel?: React.ReactNode; petId?: string | null }) {
  return (
    <div className="flex flex-col gap-2">
      <BackButton href={homeHref({ pet: petId ?? undefined })} label="На главную" />
      {carousel && <div className="-mr-4 sm:-mr-6">{carousel}</div>}
    </div>
  );
}

/**
 * Day switcher and the doses panel without a gap: the 44px arrows already leave 12 under the date text
 * (16 in the frame; 4 is not on the spacing scale).
 */
function DayBlock({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col">{children}</div>;
}

/** «План лечения» (yellow) and «Рекомендации» (orange) in a row under the doses panel, as in the frame. */
function SheetButtons({ sheets }: { sheets: TodaySheets }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button asChild variant="secondary">
        <SheetLink href={sheets.planHref} name="plan">
          План лечения
        </SheetLink>
      </Button>
      <Button asChild>
        <SheetLink href={sheets.recommendationsHref} name="recommendations">
          Рекомендации
        </SheetLink>
      </Button>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ScreenTransition>
        <main className="mx-auto flex w-full max-w-xl flex-col gap-4 overflow-x-clip px-4 pt-8 sm:px-6">
          {children}
          {/* Keeps the last block clear of the fixed tab bar. */}
          <div aria-hidden="true" className="h-32 shrink-0" />
        </main>
      </ScreenTransition>
      <TabBar active="today" />
    </>
  );
}

function Header({ title, progress }: { title: string; progress: string }) {
  return (
    <header className="flex min-w-0 flex-col">
      <h1 className="break-words text-title font-bold text-surface">{title}</h1>
      <p className="text-body text-on-canvas-muted">{progress}</p>
    </header>
  );
}

// "Today" screen after the Figma frames «Сегодня» (11:364, stack collapsed) and «Сегодня 2» (11:790, ?stack=open).
export function TodayScreen({ view, now = new Date() }: { view: TodayView; now?: Date }) {
  const today = moscowNow(now).date;

  if (view.kind === "error") {
    return (
      <Shell>
        <Top />
        <h1 className="text-title font-bold text-surface">Сегодня</h1>
        <Panel>
          <LoadError retryHref={view.retryHref} />
        </Panel>
      </Shell>
    );
  }

  if (view.kind === "demo") {
    const demo = demoTodayData(today);
    return (
      <Shell>
        <Top carousel={<PetCarousel pets={carouselPets(demo.pets, demo.selectedPetId)} today={today} />} />
        <Header title={demo.course.title} progress="День 2 из 10" />
        <DayBlock>
          <DayNav date={today} prevHref={null} nextHref={null} />
          <Panel>
            {view.state === "loading" ? (
              <div aria-busy="true" className="flex flex-col gap-2">
                <p className="sr-only">Загружаем приёмы</p>
                <DoseCardSkeleton />
                <DoseCardSkeleton />
                <DoseCardSkeleton />
              </div>
            ) : view.state === "empty" ? (
              noDoses
            ) : (
              <LoadError retryHref="/today" />
            )}
          </Panel>
        </DayBlock>
      </Shell>
    );
  }

  const { data, query, stackOpen, sheets } = view;
  const { course } = data;
  const pet = data.pets.find((p) => p.id === data.selectedPetId);
  const here: TodayLinkQuery = { course: query.course, pet: query.pet, date: query.date };
  return (
    <Shell>
      <Top
        petId={data.selectedPetId}
        carousel={
          data.pets.length > 0 ? <PetCarousel pets={carouselPets(data.pets, data.selectedPetId)} today={today} /> : undefined
        }
      />
      {course ? (
        <>
          <Header
            title={course.title}
            progress={progressLabel(courseProgress(course.startDate, course.endDate, data.date), course.startDate)}
          />
          <DayBlock>
            <DayNav
              date={data.date}
              prevHref={data.nav.prev ? todayHref({ ...here, date: data.nav.prev }) : null}
              nextHref={data.nav.next ? todayHref({ ...here, date: data.nav.next }) : null}
            />
            <div className="flex flex-col gap-2">
              <Panel>
                {data.doses.length === 0 ? (
                  noDoses
                ) : (
                  <TodayDoses
                    key={`${course.id}-${data.date}`}
                    doses={data.doses}
                    kind={data.kind}
                    stackOpen={stackOpen}
                    openStackHref={todayHref({ ...here, stack: "open" })}
                    closeStackHref={todayHref(here)}
                  />
                )}
              </Panel>
              {/* 8 under the panel, as in the frame. */}
              <SheetButtons sheets={sheets} />
            </div>
          </DayBlock>
          <PlanSheet
            open={sheets.open === "plan"}
            closeHref={sheets.closeHref}
            petName={pet?.name ?? course.petName}
            startDate={course.startDate}
            plan={sheets.plan}
          />
          <RecommendationsSheet open={sheets.open === "recommendations"} closeHref={sheets.closeHref} plan={sheets.plan} />
        </>
      ) : (
        <Panel>
          {pet ? (
            <NewCourse
              title="Курса пока нет"
              description={`У питомца ${pet.name} нет курса лечения. Курс создаётся по назначению врача.`}
            />
          ) : (
            <NewCourse title="Курсов пока нет" description="Создайте курс по назначению врача — и его приёмы появятся здесь." />
          )}
        </Panel>
      )}
    </Shell>
  );
}
