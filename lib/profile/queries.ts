// Profile reads through the server Supabase client (user's session; RLS: own profile and own settings).
import { createClient } from "@/lib/supabase/server";

export interface ProfileView {
  displayName: string | null;
  phone: string | null;
  notificationsEnabled: boolean;
  reportEmail: string | null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Name from profiles, the rest from user_settings (no row yet — empty, notifications off); null on a read error. */
export async function getProfileView(userId: string): Promise<ProfileView | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const [profile, settings] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
    supabase.from("user_settings").select("phone, notifications_enabled, report_email").eq("user_id", userId).maybeSingle(),
  ]);
  if (profile.error || settings.error) return null;
  return {
    displayName: text(profile.data?.display_name),
    phone: text(settings.data?.phone),
    notificationsEnabled: settings.data?.notifications_enabled === true,
    reportEmail: text(settings.data?.report_email),
  };
}
