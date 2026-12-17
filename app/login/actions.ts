"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  hasErrors,
  LOGIN_MESSAGES,
  loginErrorMessage,
  normalizeLogin,
  validateLogin,
  type LoginFieldErrors,
} from "@/lib/auth/validate-login";

export interface LoginState {
  email: string;
  fieldErrors: LoginFieldErrors;
  formError: string | null;
}

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const input = normalizeLogin({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });

  // Validate again on the server: the client check can be bypassed.
  const fieldErrors = validateLogin(input);
  if (hasErrors(fieldErrors)) return { email: input.email, fieldErrors, formError: null };

  const supabase = await createClient();
  if (!supabase) return { email: input.email, fieldErrors: {}, formError: LOGIN_MESSAGES.failed };

  let message: string | null = null;
  try {
    const { error } = await supabase.auth.signInWithPassword(input);
    if (error) message = loginErrorMessage(error);
  } catch {
    message = LOGIN_MESSAGES.failed;
  }
  if (message) return { email: input.email, fieldErrors: {}, formError: message };

  redirect("/courses");
}
