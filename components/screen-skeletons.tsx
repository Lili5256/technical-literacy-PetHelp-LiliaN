import { CourseScreenShell } from "@/components/course-screen-shell";
import { DoseCardSkeleton } from "@/components/dose-card-skeleton";
import { ScreenTransition } from "@/components/screen-transition";
import { TabBar } from "@/components/tab-bar";
import { TreatmentCourseCardSkeleton } from "@/components/treatment-course-card-skeleton";

const block = "animate-pulse bg-muted motion-reduce:animate-none";

// Instant screens of loading.tsx (spec 017): the shape of the screen and the tab bar while the server answers.
// A tab press shows them at once (Link prefetches the route up to its loading.tsx).

export function TodaySkeleton() {
  return (
    <>
      <ScreenTransition>
        <main aria-busy="true" className="mx-auto flex w-full max-w-xl flex-col gap-4 overflow-x-clip px-4 pt-8 sm:px-6">
          <p className="sr-only">Загружаем приёмы</p>
          <div aria-hidden="true" className="flex flex-col gap-2">
            <div className="size-11 rounded-pill bg-surface" />
            <div className={`h-40 rounded-card ${block}`} />
          </div>
          <div aria-hidden="true" className="flex flex-col gap-2">
            <div className={`h-10 w-2/3 rounded-control ${block}`} />
            <div className={`h-6 w-1/3 rounded-control ${block}`} />
          </div>
          <div aria-hidden="true" className="flex flex-col gap-2 rounded-card bg-muted p-2 pb-6">
            <DoseCardSkeleton />
            <DoseCardSkeleton />
            <DoseCardSkeleton />
          </div>
        </main>
      </ScreenTransition>
      <TabBar active="today" />
    </>
  );
}

export function ProfileSkeleton() {
  return (
    <>
      <ScreenTransition>
        <main aria-busy="true" className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-8 sm:px-6">
          <h1 className="pb-4 text-center text-title font-bold text-surface">Профиль</h1>
          <p className="sr-only">Загружаем профиль</p>
          {/* Cards of the frame 71:373: name and phone, notifications, report email, about and support. */}
          <div aria-hidden="true" className={`h-24 rounded-card ${block}`} />
          <div aria-hidden="true" className={`h-18 rounded-card ${block}`} />
          <div aria-hidden="true" className={`h-14 rounded-card ${block}`} />
          <div aria-hidden="true" className={`h-24 rounded-card ${block}`} />
        </main>
      </ScreenTransition>
      <TabBar active="profile" />
    </>
  );
}

/** Course screens (/courses/[id], /courses/new, edit): nested loading.tsx, so they do not show the list skeleton. */
export function CourseSkeleton() {
  return (
    <CourseScreenShell>
      <div aria-busy="true" className="flex flex-col gap-4">
        <p className="sr-only">Загружаем курс</p>
        <TreatmentCourseCardSkeleton />
        <div aria-hidden="true" className={`h-32 rounded-card ${block}`} />
      </div>
    </CourseScreenShell>
  );
}

export function HomeSkeleton() {
  return (
    <>
      <ScreenTransition>
        <main aria-busy="true" className="mx-auto flex w-full max-w-xl flex-col gap-4 overflow-x-clip px-4 pt-8 sm:px-6">
          <h1 className="sr-only">Главная</h1>
          <p className="sr-only">Загружаем главную</p>
          <div aria-hidden="true" className={`h-40 rounded-card ${block}`} />
          <div aria-hidden="true" className="flex gap-2">
            <div className={`h-37 w-33 shrink-0 rounded-card ${block}`} />
            <div className={`h-37 w-33 shrink-0 rounded-card ${block}`} />
            <div className={`h-37 w-33 shrink-0 rounded-card ${block}`} />
          </div>
          <div aria-hidden="true" className="h-16 rounded-card bg-primary" />
          <div aria-hidden="true" className="flex flex-col gap-4 rounded-card bg-muted px-2 pt-6 pb-8">
            <div className="mx-auto h-7 w-2/3 rounded-control bg-neutral" />
            <div className="h-16 rounded-control bg-neutral" />
            <div className="h-44 rounded-card bg-info" />
            <div className="h-64 rounded-card bg-accent" />
          </div>
        </main>
      </ScreenTransition>
      <TabBar active="home" />
    </>
  );
}
