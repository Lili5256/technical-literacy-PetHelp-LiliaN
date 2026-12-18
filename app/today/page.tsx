import { notFound } from "next/navigation";
import { TodayScreen, type TodayView } from "@/components/today-screen";
import { requireUser } from "@/lib/auth/session";
import { todayHref } from "@/lib/today/links";
import { getTodayView } from "@/lib/today/queries";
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

  const query = { course: first(params.course), pet: first(params.pet), date: first(params.date) };
  const result = await getTodayView({ courseId: query.course, petId: query.pet, date: query.date }, user.id, now);
  if (result.status === "not_found") notFound();

  const view: TodayView =
    result.status === "ok"
      ? { kind: "live", data: result.data, stackOpen: first(params.stack) === "open", query }
      : { kind: "error", retryHref: todayHref(query) };
  return <TodayScreen view={view} now={now} />;
}
