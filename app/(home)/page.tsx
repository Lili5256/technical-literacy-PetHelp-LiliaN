import { notFound } from "next/navigation";
import { HomeScreen } from "@/components/home-screen";
import { HomeSkeleton } from "@/components/screen-skeletons";
import { requireUser } from "@/lib/auth/session";
import { homeHref, parseCalendarView } from "@/lib/home/home";
import { getHomeView } from "@/lib/home/queries";
import { parseTodayState } from "@/lib/today-state";

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

// Home screen «Главная» (spec 018a). Without a session proxy.ts redirects to /login before this page.
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const demo = parseTodayState(params.state);
  const calendar = parseCalendarView(first(params.calendar));

  // ?state=loading|empty|error shows the demo state; otherwise the state comes from the database.
  if (demo === "loading") return <HomeSkeleton />;
  if (demo === "empty") return <HomeScreen view={{ kind: "empty" }} />;
  if (demo === "error") return <HomeScreen view={{ kind: "error", retryHref: "/" }} />;

  const pet = first(params.pet);
  const now = new Date();
  const result = await getHomeView({ petId: pet }, user.id, now);
  if (result.status === "not_found") notFound();
  if (result.status !== "ok") return <HomeScreen view={{ kind: "error", retryHref: homeHref({ pet, calendar }) }} />;
  if (result.data.pets.length === 0) return <HomeScreen view={{ kind: "empty" }} />;
  return <HomeScreen view={{ kind: "live", data: result.data, calendar }} now={now} />;
}
