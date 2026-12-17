import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";

// Start page: signed-in users go to their courses, others to the login screen.
// proxy.ts usually redirects earlier; this is the server-side fallback.
export default async function Home() {
  redirect((await getCurrentUser()) ? "/courses" : "/login");
}
