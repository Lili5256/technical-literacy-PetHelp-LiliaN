import { CoursesScreen } from "@/components/courses-screen";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { isCourseRole, type RolesByTitle } from "@/lib/course-roles";
import { createClient } from "@/lib/supabase/server";
import { parseTodayState } from "@/lib/today-state";
import { signOut } from "./actions";

/** Roles of the user in their courses, keyed by course title (RLS returns only the user's rows). */
async function loadRolesByTitle(userId: string): Promise<RolesByTitle> {
  const supabase = await createClient();
  if (!supabase) return {};
  const { data, error } = await supabase
    .from("course_members")
    .select("role, courses(title)")
    .eq("user_id", userId);
  if (error || !data) return {};

  const roles: RolesByTitle = {};
  for (const row of data) {
    // courses is a to-one relation; supabase-js types it as an object or an array depending on inference.
    const course = Array.isArray(row.courses) ? row.courses[0] : row.courses;
    if (course?.title && isCourseRole(row.role)) roles[course.title] = row.role;
  }
  return roles;
}

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const user = await requireUser();
  const [{ state }, roles] = await Promise.all([searchParams, loadRolesByTitle(user.id)]);

  return (
    <CoursesScreen
      state={parseTodayState(state)}
      roles={roles}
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
