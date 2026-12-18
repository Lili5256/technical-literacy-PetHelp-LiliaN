import { createClient } from "@/lib/supabase/server";

/** display_name of the user's own profile (RLS: own row), or null when empty or unreadable. */
export async function getDisplayName(userId: string): Promise<string | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle();
  if (error || !data) return null;
  const name = typeof data.display_name === "string" ? data.display_name.trim() : "";
  return name || null;
}
