import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/error-message";
import { TabBar } from "@/components/tab-bar";
import { TreatmentCourseCard } from "@/components/treatment-course-card";
import { TreatmentCourseCardSkeleton } from "@/components/treatment-course-card-skeleton";
import type { RolesByTitle } from "@/lib/course-roles";
import { mockCourses } from "@/lib/mock-courses";
import type { TodayState } from "@/lib/today-state";

function CoursesContent({ state, roles }: { state: TodayState; roles: RolesByTitle }) {
  switch (state) {
    case "loading":
      return (
        <div aria-busy="true" className="flex flex-col gap-4">
          <p className="sr-only">Загружаем курсы</p>
          <TreatmentCourseCardSkeleton />
          <TreatmentCourseCardSkeleton />
        </div>
      );
    case "empty":
      return (
        <ErrorMessage
          tone="neutral"
          title="Курсов пока нет"
          description="Сфотографируйте выписку врача — и курс появится здесь."
          action={
            <Button asChild>
              <a href="/courses/new">Новый курс</a>
            </Button>
          }
        />
      );
    case "error":
      return (
        <ErrorMessage
          tone="danger"
          title="Не удалось загрузить курсы"
          description="Проверьте соединение и попробуйте ещё раз."
          action={
            <Button asChild>
              <a href="/courses">Повторить</a>
            </Button>
          }
        />
      );
    default:
      return (
        <ul className="flex flex-col gap-4">
          {mockCourses.map((course) => (
            <li key={course.id}>
              <TreatmentCourseCard course={course} role={roles[course.courseTitle]} />
            </li>
          ))}
        </ul>
      );
  }
}

// "My courses" screen (PRODUCT.md), layout after the Figma frame «Главная» (8:403).
// headerAction: slot next to the title (the sign-out form is passed by the page).
export function CoursesScreen({
  state,
  roles = {},
  headerAction,
}: {
  state: TodayState;
  roles?: RolesByTitle;
  headerAction?: ReactNode;
}) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pt-8 sm:px-6">
        <div className="flex min-w-0 items-center justify-between gap-4">
          <h1 className="min-w-0 truncate text-title font-bold text-surface">Мои курсы</h1>
          {headerAction}
        </div>
        <CoursesContent state={state} roles={roles} />
        {/* Keeps the last card clear of the fixed tab bar. */}
        <div aria-hidden="true" className="h-32 shrink-0" />
      </main>
      <TabBar active="courses" />
    </>
  );
}
