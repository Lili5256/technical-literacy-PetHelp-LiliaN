"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  ACCOUNT_MESSAGES,
  accountInputFromFormData,
  accountSaveError,
  hasAccountErrors,
  normalizeAccount,
  validateAccount,
  type AccountFieldErrors,
  type AccountInput,
} from "@/lib/profile/validate";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  // Clears the session cookies even if the network call fails.
  await supabase?.auth.signOut().catch(() => undefined);
  redirect("/login");
}

export interface AccountState {
  values: AccountInput;
  fieldErrors: AccountFieldErrors;
  formError: string | null;
  /** Saved: the sheet closes itself (BottomSheet close, DESIGN.md «Шторки»). */
  saved: boolean;
}

/**
 * Sheet «Личные данные»: name into profiles, phone and report email into user_settings.
 * Two requests: if the second fails the name is already saved; saving again is safe.
 */
export async function saveAccount(_prev: AccountState, formData: FormData): Promise<AccountState> {
  const values = normalizeAccount(accountInputFromFormData(formData));
  const fieldErrors = validateAccount(values);
  if (hasAccountErrors(fieldErrors)) return { values, fieldErrors, formError: null, saved: false };

  const failed: AccountState = { values, fieldErrors: {}, formError: ACCOUNT_MESSAGES.saveFailed, saved: false };
  const user = await getCurrentUser();
  const supabase = await createClient();
  if (!user || !supabase) return failed;

  try {
    const profile = await supabase.from("profiles").update({ display_name: values.displayName }).eq("id", user.id).select("id");
    if (profile.error) return { values, ...accountSaveError(profile.error), saved: false };
    if (!profile.data || profile.data.length === 0) return failed;

    // user_id is left out: it comes from default auth.uid(), and on conflict PostgREST would try to update it
    // (the grant does not allow that). The policy checks the row belongs to the caller.
    const settings = await supabase
      .from("user_settings")
      .upsert({ phone: values.phone || null, report_email: values.reportEmail || null }, { onConflict: "user_id" });
    if (settings.error) return { values, ...accountSaveError(settings.error), saved: false };
  } catch {
    return failed;
  }

  revalidatePath("/profile");
  return { values, fieldErrors: {}, formError: null, saved: true };
}

export type NotificationsResult = { ok: true } | { ok: false; message: string };

/** Switch «Уведомления»: stores the choice only, nothing is sent (spec 019). */
export async function setNotifications(enabled: boolean): Promise<NotificationsResult> {
  const failed: NotificationsResult = { ok: false, message: ACCOUNT_MESSAGES.notificationsFailed };
  if (typeof enabled !== "boolean") return failed;
  const supabase = await createClient();
  if (!supabase) return failed;
  try {
    const { error } = await supabase
      .from("user_settings")
      .upsert({ notifications_enabled: enabled }, { onConflict: "user_id" });
    if (error) return failed;
  } catch {
    return failed;
  }
  revalidatePath("/profile");
  return { ok: true };
}
