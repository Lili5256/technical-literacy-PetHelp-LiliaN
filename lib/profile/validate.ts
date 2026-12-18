// Fields of the sheet «Личные данные» (spec 019). Shared by the client form and the Server Action;
// the same limits are enforced by check constraints in the database (migration user_settings).
import { EMAIL_PATTERN } from "@/lib/auth/validate-login";
import { charLength } from "@/lib/courses/validate-course";

export interface AccountInput {
  displayName: string;
  phone: string;
  reportEmail: string;
}

export type AccountField = keyof AccountInput;
export type AccountFieldErrors = Partial<Record<AccountField, string>>;

export const ACCOUNT_LIMITS = { displayName: 60, phoneMin: 5, phoneMax: 20, reportEmail: 254 } as const;

export const ACCOUNT_MESSAGES = {
  nameRequired: "Введите имя",
  nameTooLong: `Имя — не длиннее ${ACCOUNT_LIMITS.displayName} символов`,
  phoneChars: "Телефон — цифры, пробелы, «+», «-» и скобки",
  phoneLength: `Телефон — от ${ACCOUNT_LIMITS.phoneMin} до ${ACCOUNT_LIMITS.phoneMax} символов`,
  emailFormat: "Введите почту в формате name@example.com",
  emailTooLong: `Почта — не длиннее ${ACCOUNT_LIMITS.reportEmail} символов`,
  saveFailed: "Не удалось сохранить. Проверьте соединение и попробуйте ещё раз",
  notificationsFailed: "Не удалось сохранить выбор. Проверьте соединение и попробуйте ещё раз",
} as const;

const PHONE_CHARS = /^[0-9+\-() ]+$/;

/** Trims every field and collapses runs of spaces in the phone. */
export function normalizeAccount(input: AccountInput): AccountInput {
  return {
    displayName: input.displayName.trim(),
    phone: input.phone.trim().replace(/\s+/g, " "),
    reportEmail: input.reportEmail.trim(),
  };
}

/** Field errors; an empty object means the form is valid. Phone and report email are optional. */
export function validateAccount(raw: AccountInput): AccountFieldErrors {
  const input = normalizeAccount(raw);
  const errors: AccountFieldErrors = {};

  if (!input.displayName) errors.displayName = ACCOUNT_MESSAGES.nameRequired;
  else if (charLength(input.displayName) > ACCOUNT_LIMITS.displayName) errors.displayName = ACCOUNT_MESSAGES.nameTooLong;

  if (input.phone) {
    if (!PHONE_CHARS.test(input.phone)) errors.phone = ACCOUNT_MESSAGES.phoneChars;
    else if (charLength(input.phone) < ACCOUNT_LIMITS.phoneMin || charLength(input.phone) > ACCOUNT_LIMITS.phoneMax)
      errors.phone = ACCOUNT_MESSAGES.phoneLength;
  }

  if (input.reportEmail) {
    if (charLength(input.reportEmail) > ACCOUNT_LIMITS.reportEmail) errors.reportEmail = ACCOUNT_MESSAGES.emailTooLong;
    else if (!EMAIL_PATTERN.test(input.reportEmail)) errors.reportEmail = ACCOUNT_MESSAGES.emailFormat;
  }

  return errors;
}

export function hasAccountErrors(errors: AccountFieldErrors): boolean {
  return Object.values(errors).some(Boolean);
}

export function accountInputFromFormData(formData: FormData): AccountInput {
  const text = (key: AccountField) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return { displayName: text("displayName"), phone: text("phone"), reportEmail: text("reportEmail") };
}

/** Check constraint name -> field and message (migration user_settings). */
const CONSTRAINTS: Record<string, { field: AccountField; message: string }> = {
  profiles_display_name_check: { field: "displayName", message: ACCOUNT_MESSAGES.nameTooLong },
  user_settings_phone_check: { field: "phone", message: ACCOUNT_MESSAGES.phoneLength },
  user_settings_report_email_check: { field: "reportEmail", message: ACCOUNT_MESSAGES.emailTooLong },
};

export interface MappedAccountError {
  fieldErrors: AccountFieldErrors;
  formError: string | null;
}

/** Database error of saving the account; raw database text is never returned. */
export function accountSaveError(error: { code?: string; message?: string; details?: string | null } | null | undefined): MappedAccountError {
  if (error?.code === "23514") {
    const text = `${error.message ?? ""} ${error.details ?? ""}`;
    const name = Object.keys(CONSTRAINTS).find((c) => text.includes(c));
    if (name) {
      const { field, message } = CONSTRAINTS[name];
      return { fieldErrors: { [field]: message }, formError: null };
    }
  }
  return { fieldErrors: {}, formError: ACCOUNT_MESSAGES.saveFailed };
}

/** Value of a profile row: «Не указано» when empty. */
export function shownValue(value: string | null | undefined): string | null {
  const text = value?.trim();
  return text ? text : null;
}
