// Login form validation and user-facing error messages. Shared by the client form and the Server Action.

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginFieldErrors {
  email?: string;
  password?: string;
}

export const LOGIN_MESSAGES = {
  emailRequired: "Введите почту",
  emailFormat: "Введите почту в формате name@example.com",
  passwordRequired: "Введите пароль",
  invalidCredentials: "Неверная почта или пароль",
  failed: "Не удалось войти. Проверьте соединение и попробуйте ещё раз",
} as const;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trims the email; the password is kept as typed. */
export function normalizeLogin(input: LoginInput): LoginInput {
  return { email: input.email.trim(), password: input.password };
}

/** Returns field errors; an empty object means the form is valid. */
export function validateLogin(input: LoginInput): LoginFieldErrors {
  const { email, password } = normalizeLogin(input);
  const errors: LoginFieldErrors = {};
  if (!email) errors.email = LOGIN_MESSAGES.emailRequired;
  else if (!EMAIL_PATTERN.test(email)) errors.email = LOGIN_MESSAGES.emailFormat;
  if (!password) errors.password = LOGIN_MESSAGES.passwordRequired;
  return errors;
}

export function hasErrors(errors: LoginFieldErrors): boolean {
  return Boolean(errors.email || errors.password);
}

/** Maps a Supabase Auth error to a Russian message; the raw Supabase text is never shown. */
export function loginErrorMessage(error: { code?: string; status?: number } | null | undefined): string {
  if (error?.code === "invalid_credentials" || error?.status === 400) {
    return LOGIN_MESSAGES.invalidCredentials;
  }
  return LOGIN_MESSAGES.failed;
}
