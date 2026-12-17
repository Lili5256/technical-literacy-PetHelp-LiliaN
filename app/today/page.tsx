import { TodayScreen } from "@/components/today-screen";
import { parseTodayState } from "@/lib/today-state";

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { state } = await searchParams;
  return <TodayScreen state={parseTodayState(state)} />;
}
