import { CoursesScreen } from "@/components/courses-screen";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { listMyCourses } from "@/lib/courses/queries";
import type { Course } from "@/lib/courses/types";
import { parseTodayState, type TodayState } from "@/lib/today-state";
import { signOut } from "./actions";

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const user = await requireUser();
  const demo = parseTodayState((await searchParams).state);

  // ?state=loading|empty|error shows the demo state; otherwise the state comes from the database.
  let state: TodayState = demo;
  let courses: Course[] = [];
  if (demo === "success") {
    const result = await listMyCourses(user.id);
    if (!result.ok) state = "error";
    else if (result.courses.length === 0) state = "empty";
    else courses = result.courses;
  }

  return (
    <CoursesScreen
      state={state}
      courses={courses}
      headerAction={
        <form action={signOut}>
          <Button type="submit" variant="tertiary">
            Выйти
          </Button>
        </form>
      }
    />
  );
}
