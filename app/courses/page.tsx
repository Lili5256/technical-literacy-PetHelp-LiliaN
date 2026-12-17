import { CoursesScreen } from "@/components/courses-screen";
import { parseTodayState } from "@/lib/today-state";

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { state } = await searchParams;
  return <CoursesScreen state={parseTodayState(state)} />;
}
