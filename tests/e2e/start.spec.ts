import { test, expect } from "@playwright/test";
test("стартовый экран и запрос к серверу доступны без ключей", async ({
  page,
}) => {
  // Without a session the start page redirects to the login screen.
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { name: "PetHelp" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Войти" })).toBeVisible();
  await page.goto("/api/health");
  await expect(page.locator("body")).toContainText('"ok":true');
});

test("«Главная», /courses и экраны курса без входа перенаправляют на /login", async ({ page }) => {
  for (const path of [
    "/",
    "/?calendar=month",
    "/courses",
    "/today",
    "/profile",
    "/profile?sheet=account",
    "/profile?sheet=about",
    "/profile?sheet=delete-account",
    "/today?course=11111111-1111-4111-8111-111111111111",
    "/today?sheet=plan",
    "/today?sheet=recommendations",
    "/courses/new",
    "/courses/11111111-1111-4111-8111-111111111111",
    "/courses/11111111-1111-4111-8111-111111111111/edit",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
});
