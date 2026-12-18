import { describe, expect, test } from "vitest";
import {
  hasErrors,
  LOGIN_MESSAGES,
  loginErrorMessage,
  normalizeLogin,
  validateLogin,
} from "@/lib/auth/validate-login";
import { authRedirectPath } from "@/lib/supabase/proxy";

describe("validateLogin", () => {
  test("empty fields: both errors", () => {
    expect(validateLogin({ email: "", password: "" })).toEqual({
      email: LOGIN_MESSAGES.emailRequired,
      password: LOGIN_MESSAGES.passwordRequired,
    });
  });

  test("spaces only in email count as empty", () => {
    expect(validateLogin({ email: "   ", password: "x" }).email).toBe(LOGIN_MESSAGES.emailRequired);
  });

  test.each(["owner", "owner@", "owner@pethelp", "@pethelp.test", "own er@pethelp.test"])(
    "bad email format: %s",
    (email) => {
      expect(validateLogin({ email, password: "secret" }).email).toBe(LOGIN_MESSAGES.emailFormat);
    },
  );

  test("valid input has no errors; email is trimmed, password kept as typed", () => {
    const input = { email: "  owner@pethelp.test ", password: " p@ss " };
    expect(hasErrors(validateLogin(input))).toBe(false);
    expect(normalizeLogin(input)).toEqual({ email: "owner@pethelp.test", password: " p@ss " });
  });
});

describe("loginErrorMessage", () => {
  test("invalid credentials -> «Неверная почта или пароль»", () => {
    expect(loginErrorMessage({ code: "invalid_credentials", status: 400 })).toBe("Неверная почта или пароль");
    expect(loginErrorMessage({ status: 400 })).toBe("Неверная почта или пароль");
  });

  test("network, server or unknown errors -> generic Russian message", () => {
    const failed = "Не удалось войти. Проверьте соединение и попробуйте ещё раз";
    expect(loginErrorMessage({ status: 0 })).toBe(failed);
    expect(loginErrorMessage({ status: 500, code: "unexpected_failure" })).toBe(failed);
    expect(loginErrorMessage(null)).toBe(failed);
  });

  test("raw Supabase text never leaks", () => {
    const error = Object.assign(new Error("Invalid login credentials"), { code: "invalid_credentials", status: 400 });
    expect(loginErrorMessage(error)).not.toContain("Invalid");
  });
});

describe("authRedirectPath", () => {
  test("start page goes to courses or login", () => {
    expect(authRedirectPath("/", true)).toBe("/courses");
    expect(authRedirectPath("/", false)).toBe("/login");
  });

  test("protected pages require sign-in", () => {
    expect(authRedirectPath("/courses", false)).toBe("/login");
    expect(authRedirectPath("/courses/new", false)).toBe("/login");
    expect(authRedirectPath("/today", false)).toBe("/login");
    expect(authRedirectPath("/profile", false)).toBe("/login");
    expect(authRedirectPath("/profile", true)).toBeNull();
    expect(authRedirectPath("/courses", true)).toBeNull();
    expect(authRedirectPath("/coursesx", false)).toBeNull();
  });

  test("login page sends a signed-in user to courses; API is untouched", () => {
    expect(authRedirectPath("/login", true)).toBe("/courses");
    expect(authRedirectPath("/login", false)).toBeNull();
    expect(authRedirectPath("/api/health", false)).toBeNull();
  });
});
