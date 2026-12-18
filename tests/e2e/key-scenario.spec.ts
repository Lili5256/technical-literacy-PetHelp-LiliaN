import { test, expect, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Key scenario from docs/acceptance.md. Needs a real Supabase project with the demo data (supabase/seed.sql)
// and the credentials below. Without them the test FAILS (it is never skipped), so a CI without secrets is red.
const REQUIRED = ["E2E_OWNER_EMAIL", "E2E_OWNER_PASSWORD", "E2E_HELPER_EMAIL", "E2E_HELPER_PASSWORD"] as const;

function credentials() {
  const missing = REQUIRED.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(
      `Key scenario e2e: environment variables are not set: ${missing.join(", ")}. ` +
        "Set them in the terminal (or as GitHub Actions secrets) — see README, «Переменные окружения».",
    );
  }
  return {
    owner: { email: process.env.E2E_OWNER_EMAIL!, password: process.env.E2E_OWNER_PASSWORD! },
    helper: { email: process.env.E2E_HELPER_EMAIL!, password: process.env.E2E_HELPER_PASSWORD! },
  };
}

// Demo course «Лечение Рони» (supabase/seed.sql): the helper's course, read only here.
const RONI_COURSE_ID = "d0000000-0000-4000-8000-000000000011";

/** A day in Moscow time, like the app counts days. */
function moscowDay(offsetDays: number): string {
  const day = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(day);
}

async function signIn(page: Page, user: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Почта").fill(user.email);
  await page.getByLabel("Пароль").fill(user.password);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

async function openAs(browser: Browser, user: { email: string; password: string }) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await signIn(page, user);
  return { context, page };
}

/** Best effort: the interface cannot delete a pet, so the owner removes the test pet through the API (RLS applies). */
async function removeTestPet(user: { email: string; password: string }, petName: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return;
  try {
    const supabase = createClient(url, key, { auth: { persistSession: false } });
    await supabase.auth.signInWithPassword(user);
    await supabase.from("pets").delete().eq("name", petName);
  } catch {
    // The leftover pet has no course and is not shown on the screens.
  }
}

test("ключевой сценарий: владелец отмечает приём, помощник и чужой видят верное", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const { owner, helper } = credentials();
  const stamp = Date.now();
  const petName = `E2E-${stamp}`;
  const yesterday = moscowDay(-1);
  let courseId: string | null = null;

  try {
    // Дано: владелец вошёл и создал свой курс «вчера — завтра» с одним препаратом.
    await signIn(page, owner);
    await page.goto("/courses/new");
    await page.getByLabel("Кличка").fill(petName);
    await page.getByLabel("Вид").selectOption("dog");
    await page.getByLabel("Название курса").fill(`E2E курс ${stamp}`);
    await page.getByLabel("Дата начала").fill(yesterday);
    await page.getByLabel("Дата окончания").fill(moscowDay(1));
    await page.locator('[name="medications.0.name"]').fill("E2E-препарат");
    await page.locator('[name="medications.0.dose"]').fill("1 таблетка");
    await page.locator('[name="medications.0.doseTime"]').fill("09:00");
    await page.getByRole("button", { name: "Создать курс" }).click();
    await expect(page).toHaveURL(/\/courses\/[0-9a-f-]{36}$/);
    courseId = page.url().split("/").pop()!;

    // Когда: открывает «Сегодня» курса и нажимает «Принято».
    await page.goto(`/today?course=${courseId}`);
    await page.getByRole("button", { name: "Принято", exact: true }).click();

    // Тогда: карточка отмечена, кнопок нет, после перезагрузки подпись «Уже принято … · вы».
    await expect(page.getByText(/Принято в \d{2}:\d{2} · вы/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Принято", exact: true })).toHaveCount(0);
    await page.goto(`/today?course=${courseId}&stack=open`);
    await expect(page.getByText(/Уже принято в \d{2}:\d{2} · вы/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Принято", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Пропущено", exact: true })).toHaveCount(0);

    // Обратный случай: прошлый день своего курса — без кнопок.
    await page.goto(`/today?course=${courseId}&date=${yesterday}`);
    await expect(page.getByText("E2E-препарат").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Принято", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Пропущено", exact: true })).toHaveCount(0);

    // Обратный случай: помощник — не участник тестового курса, курса не видит.
    const outsider = await openAs(browser, helper);
    try {
      await outsider.page.goto(`/courses/${courseId}`);
      await expect(outsider.page.getByRole("heading", { name: "Курс не найден" })).toBeVisible();
      await expect(outsider.page.getByText("E2E-препарат")).toHaveCount(0);

      // Помощник на курсе Рони (только чтение): вчерашние отметки видны, кнопок нет.
      await outsider.page.goto(`/today?course=${RONI_COURSE_ID}&date=${yesterday}&stack=open`);
      await expect(outsider.page.getByText(/Уже (принято|пропущено) в \d{2}:\d{2} · \S+/).first()).toBeVisible();
      await expect(outsider.page.getByRole("button", { name: "Принято", exact: true })).toHaveCount(0);
      await expect(outsider.page.getByRole("button", { name: "Пропущено", exact: true })).toHaveCount(0);
    } finally {
      await outsider.context.close();
    }
  } finally {
    // Уборка: курс удаляется через интерфейс, питомец — запросом владельца.
    if (courseId) {
      await page.goto(`/courses/${courseId}`);
      await page.getByRole("button", { name: "Удалить", exact: true }).click();
      await page.getByRole("button", { name: "Удалить курс", exact: true }).click();
      await expect(page).toHaveURL(/\/$/);
      await page.goto(`/courses/${courseId}`);
      await expect(page.getByRole("heading", { name: "Курс не найден" })).toBeVisible();
    }
    await removeTestPet(owner, petName);
  }
});
