import { notFound } from "next/navigation";
import { TodayScreen, type TodayView } from "@/components/today-screen";
import { requireUser } from "@/lib/auth/session";
import { getTodayCourse } from "@/lib/today/queries";
import { parseTodayState } from "@/lib/today-state";

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const demo = parseTodayState(params.state);
  const now = new Date();

  // ?state=loading|empty|error shows the demo state; otherwise the state comes from the database.
  if (demo !== "success") return <TodayScreen view={{ kind: "demo", state: demo }} now={now} />;

  const courseId = first(params.course);
  const result = await getTodayCourse(courseId, user.id, now);
  if (result.status === "not_found") notFound();

  let view: TodayView;
  if (result.status === "ok") view = { kind: "live", course: result.course, doses: result.doses };
  else if (result.status === "no_courses") view = { kind: "no_courses" };
  else view = { kind: "error", retryHref: courseId ? `/today?course=${encodeURIComponent(courseId)}` : "/today" };

  return <TodayScreen view={view} now={now} />;
}
