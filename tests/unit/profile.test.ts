import { describe, expect, test, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { NOT_SET, ProfileScreen, type ProfileActions, type ProfileSheets } from "@/components/profile-screen";
import { Switch } from "@/components/ui/switch";
import type { ProfileView } from "@/lib/profile/queries";
import { SUPPORT_HREF } from "@/lib/profile/support";
import {
  ACCOUNT_MESSAGES,
  accountInputFromFormData,
  accountSaveError,
  hasAccountErrors,
  normalizeAccount,
  validateAccount,
} from "@/lib/profile/validate";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }) }));

const valid = { displayName: "Олеся", phone: "+7 928 123-45-67", reportEmail: "olesya@mail.ru" };

describe("account fields (spec 019)", () => {
  test("valid input has no errors; phone and report email are optional", () => {
    expect(validateAccount(valid)).toEqual({});
    expect(validateAccount({ displayName: "Олеся", phone: "", reportEmail: "" })).toEqual({});
  });

  test("name: required, at most 60 characters (counted as in Postgres)", () => {
    expect(validateAccount({ ...valid, displayName: "   " }).displayName).toBe(ACCOUNT_MESSAGES.nameRequired);
    expect(validateAccount({ ...valid, displayName: "я".repeat(61) }).displayName).toBe(ACCOUNT_MESSAGES.nameTooLong);
    expect(validateAccount({ ...valid, displayName: "я".repeat(60) }).displayName).toBeUndefined();
    // An emoji is one character, as char_length() counts it.
    expect(validateAccount({ ...valid, displayName: "🐶".repeat(60) }).displayName).toBeUndefined();
  });

  test("phone: digits, spaces, + - ( ) only; 5 to 20 characters", () => {
    expect(validateAccount({ ...valid, phone: "+7 928 abc" }).phone).toBe(ACCOUNT_MESSAGES.phoneChars);
    expect(validateAccount({ ...valid, phone: "1234" }).phone).toBe(ACCOUNT_MESSAGES.phoneLength);
    expect(validateAccount({ ...valid, phone: "1".repeat(21) }).phone).toBe(ACCOUNT_MESSAGES.phoneLength);
    expect(validateAccount({ ...valid, phone: "+7 (928) 123-45-67" }).phone).toBeUndefined();
  });

  test("report email: name@example.com format", () => {
    expect(validateAccount({ ...valid, reportEmail: "olesya.mail.ru" }).reportEmail).toBe(ACCOUNT_MESSAGES.emailFormat);
    expect(validateAccount({ ...valid, reportEmail: "olesya@mail" }).reportEmail).toBe(ACCOUNT_MESSAGES.emailFormat);
  });

  test("values are trimmed; runs of spaces in the phone collapse", () => {
    expect(normalizeAccount({ displayName: "  Олеся ", phone: " +7  928   123 ", reportEmail: " a@b.ru " })).toEqual({
      displayName: "Олеся",
      phone: "+7 928 123",
      reportEmail: "a@b.ru",
    });
    expect(hasAccountErrors(validateAccount({ ...valid, displayName: "  Олеся  " }))).toBe(false);
  });

  test("form data is read by field name", () => {
    const data = new FormData();
    data.set("displayName", "Олеся");
    data.set("phone", "123456");
    expect(accountInputFromFormData(data)).toEqual({ displayName: "Олеся", phone: "123456", reportEmail: "" });
  });
});

describe("account save errors", () => {
  test("a check constraint goes to its field; raw database text is never shown", () => {
    const mapped = accountSaveError({
      code: "23514",
      message: 'new row for relation "profiles" violates check constraint "profiles_display_name_check"',
    });
    expect(mapped).toEqual({ fieldErrors: { displayName: ACCOUNT_MESSAGES.nameTooLong }, formError: null });
    expect(accountSaveError({ code: "23514", message: "user_settings_phone_check" }).fieldErrors.phone).toBe(
      ACCOUNT_MESSAGES.phoneLength,
    );
  });

  test("anything else is the general message", () => {
    for (const error of [null, { code: "42501", message: "permission denied for table user_settings" }, { code: "PGRST301" }]) {
      const mapped = accountSaveError(error);
      expect(mapped).toEqual({ fieldErrors: {}, formError: ACCOUNT_MESSAGES.saveFailed });
    }
  });
});

const sheets: ProfileSheets = {
  open: null,
  hrefs: {
    account: "/profile?sheet=account",
    about: "/profile?sheet=about",
    privacy: "/profile?sheet=privacy",
    "delete-account": "/profile?sheet=delete-account",
  },
  closeHref: "/profile",
};
const actions: ProfileActions = { signOut: async () => {}, saveAccount: async (s) => s, setNotifications: async () => ({ ok: true }) };
const view: ProfileView = { displayName: "Олеся", phone: "+7 928 123-45-67", notificationsEnabled: true, reportEmail: "olesya@mail.ru" };
const render = (v: ProfileView | null, open: string | null = null) =>
  renderToStaticMarkup(createElement(ProfileScreen, { view: v, sheets: { ...sheets, open }, actions }));
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("ProfileScreen (frame 71:373)", () => {
  test("blocks in the order of the frame; the header has no «‹» and «✕»", () => {
    const t = text(render(view));
    const order = [
      "Профиль",
      "Имя",
      "Олеся",
      "Номер телефона",
      "+7 928 123-45-67",
      "Уведомления",
      "Будем сообщать о необходимых приёмах лекарств",
      "Почта для отчётов",
      "olesya@mail.ru",
      "О приложении",
      "Написать в поддержку",
      "Политика конфиденциальности",
      "Выйти",
      "Удалить аккаунт",
    ];
    const positions = order.map((part) => t.indexOf(part));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    const html = render(view).split("</main>")[0];
    expect(html).not.toContain('aria-label="Назад"');
    expect(html).not.toContain(">Закрыть<");
    expect(render(view)).toContain('aria-current="page" class="flex min-h-11'); // the tab bar, «Профиль» active
  });

  test("values keep both the text size and the secondary color (no class merge)", () => {
    const html = render(view);
    expect(html).toContain('class="min-w-0 truncate text-right text-secondary text-body">Олеся<');
    expect(html).toContain('class="min-w-0 truncate text-right text-secondary font-mono text-mono">olesya@mail.ru<');
    expect(html).toMatch(/class="flex min-h-11 min-w-0 items-center justify-between gap-4 py-2 text-body text-ink /);
  });

  test("empty values show «Не указано»", () => {
    const t = text(render({ displayName: null, phone: null, notificationsEnabled: false, reportEmail: null }));
    expect(t.match(new RegExp(NOT_SET, "g"))).toHaveLength(3);
  });

  test("rows open the sheets; support is a mailto link", () => {
    const html = render(view);
    expect(html.match(/href="\/profile\?sheet=account"/g)).toHaveLength(3);
    for (const name of ["about", "privacy", "delete-account"]) expect(html).toContain(`href="/profile?sheet=${name}"`);
    expect(html).toContain(`href="${SUPPORT_HREF.replace(/&/g, "&amp;")}"`);
    expect(SUPPORT_HREF.startsWith("mailto:")).toBe(true);
  });

  test("the profile could not be read: error with «Повторить», «Выйти» stays", () => {
    const t = text(render(null));
    expect(t).toContain("Не удалось загрузить профиль");
    expect(t).toContain("Повторить");
    expect(t).toContain("Выйти");
    expect(t).not.toContain("Уведомления");
  });

  test("«Удалить аккаунт» sheet: not available, write to support", () => {
    expect(text(render(view, "delete-account"))).toContain("Пока недоступно, напишите в поддержку");
  });
});

describe("Switch", () => {
  test("role switch, aria-checked and the label", () => {
    const props = { onCheckedChange: () => {}, labelledBy: "l", describedBy: "d" };
    const on = renderToStaticMarkup(createElement(Switch, { ...props, checked: true }));
    const off = renderToStaticMarkup(createElement(Switch, { ...props, checked: false }));
    expect(on).toMatch(/role="switch" aria-checked="true" aria-labelledby="l" aria-describedby="d"/);
    expect(off).toContain('aria-checked="false"');
    expect(on).toContain("bg-primary");
    expect(off).toContain("bg-neutral");
  });
});
