"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  // Clears the session cookies even if the network call fails.
  await supabase?.auth.signOut().catch(() => undefined);
  redirect("/login");
}
