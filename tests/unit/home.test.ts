import { describe, expect, test, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { NOW } from "./fixtures/courses";
import { HomeScreen, type HomeView } from "@/components/home-screen";
import { MedsCard } from "@/components/home-treatment";
import { moscowNow } from "@/lib/courses/schedule";
import {
  calendarMarks,
  dayMonth,
  monthGrid,
  monthTitle,
  weekDays,
  weekTitle,
  weekdayIndex,
  type CalendarCourse,
} from "@/lib/home/calendar";
import { demoHomeData } from "@/lib/home/demo";
import { canAddCourse, cardDate, homeHref, medicalCards, nextDose, parseCalendarView } from "@/lib/home/home";
import { addDays } from "@/lib/today/day";
import { DEMO_DOSES, DEMO_MUSE_ID, DEMO_OWNER_ID, DEMO_RONI_ID } from "@/lib/today/demo";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));

// NOW — Thursday 17.12.2026, 12:00 Moscow.
const TODAY = moscowNow(NOW).date;
const HELPER_ID = "e0000000-0000-4000-8000-0000000000bb";

describe("calendar: weeks start on Monday", () => {
  test("weekday index: Monday 0 … Sunday 6", () => {
    expect(weekdayIndex("2026-12-14")).toBe(0);
    expect(weekdayIndex("2026-12-17")).toBe(3);
    expect(weekdayIndex("2026-12-20")).toBe(6);
  });

  test("week of a Thursday, of a Monday and of a Sunday; across months and years", () => {
    expect(weekDays("2026-12-17")).toEqual([
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
    ]);
    expect(weekDays("2026-12-14")[0]).toBe("2026-12-14");
    expect(weekDays("2026-12-20")[0]).toBe("2026-12-14");
    expect(weekDays("2027-01-01")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });

  test("December 2026 starts on Tuesday: one empty cell, five weeks", () => {
    const weeks = monthGrid("2026-12-17");
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(weeks[4]).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", null, null, null]);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  test("a month from Monday (February 2027 — four weeks) and from Sunday (November 2026 — six weeks)", () => {
    const feb = monthGrid("2027-02-10");
    expect(feb).toHaveLength(4);
    expect(feb[0][0]).toBe("2027-02-01");
    expect(feb[3][6]).toBe("2027-02-28");
    const nov = monthGrid("2026-11-05");
    expect(nov).toHaveLength(6);
    expect(nov[0]).toEqual([null, null, null, null, null, null, "2026-11-01"]);
    expect(nov[5][0]).toBe("2026-11-30");
  });

  test("titles as in the frames", () => {
    expect(weekTitle("2026-12-10")).toBe("Четверг, 10 декабря");
    expect(monthTitle("2026-12-10")).toBe("Декабрь");
    expect(dayMonth("2026-12-20")).toBe("20 декабря");
  });
});

describe("calendar dots", () => {
  const course: CalendarCourse = { id: "c", startDate: "2026-12-16", endDate: "2026-12-25", visitDate: "2026-12-15", hasPlan: true };
  const pastVisit: CalendarCourse = { id: "v", startDate: "2026-12-14", endDate: "2026-12-14", visitDate: "2026-12-14", hasPlan: false };

  test("course days of a course with a plan; visit days of any course", () => {
    const marks = calendarMarks(weekDays(TODAY), [course, pastVisit]);
    expect(marks.get("2026-12-14")).toEqual({ courseId: null, visit: true }); // a visit without a plan: no course dot
    expect(marks.get("2026-12-15")).toEqual({ courseId: null, visit: true });
    expect(marks.get("2026-12-16")).toEqual({ courseId: "c", visit: false });
    expect(marks.get("2026-12-20")).toEqual({ courseId: "c", visit: false });
    expect(marks.size).toBe(7);
  });

  test("overlapping courses: the preferred one, otherwise the latest start", () => {
    const older: CalendarCourse = { id: "old", startDate: "2026-12-01", endDate: "2026-12-31", visitDate: null, hasPlan: true };
    expect(calendarMarks(["2026-12-17"], [older, course]).get("2026-12-17")?.courseId).toBe("c");
    expect(calendarMarks(["2026-12-17"], [older, course], "old").get("2026-12-17")?.courseId).toBe("old");
  });
});

describe("medical card", () => {
  test("by visit date, newest first; without a visit date — by the start; «ДД.ММ.ГГ»", () => {
    const cards = medicalCards([
      { id: "a", title: "Приём", startDate: "2025-06-15", visitDate: "2025-06-15" },
      { id: "b", title: "Лечение", startDate: "2026-12-09", visitDate: "2026-12-08" },
      { id: "c", title: "Без даты приёма", startDate: "2025-09-28", visitDate: null },
      { id: "d", title: "Приём", startDate: "2024-05-24" },
    ]);
    expect(cards.map((c) => c.courseId)).toEqual(["b", "c", "a", "d"]);
    expect(cards[0]).toEqual({ courseId: "b", date: "2026-12-08", label: "08.12.26" });
    expect(cardDate("2024-05-24")).toBe("24.05.24");
  });

  test("the same date — by title", () => {
    const cards = medicalCards([
      { id: "z", title: "Б", startDate: "2026-01-01" },
      { id: "y", title: "А", startDate: "2026-01-01" },
    ]);
    expect(cards.map((c) => c.courseId)).toEqual(["y", "z"]);
  });
});

describe("rules of the screen", () => {
  test("«+» only for the owner of the pet", () => {
    expect(canAddCourse({ ownerId: "u1" }, "u1")).toBe(true);
    expect(canAddCourse({ ownerId: "u1" }, "u2")).toBe(false);
    expect(canAddCourse(null, "u1")).toBe(false);
  });

  test("next dose: the first one by time without a mark; null when all are marked", () => {
    expect(nextDose(DEMO_DOSES)?.title).toBe("Трамадол");
    const unsorted = [DEMO_DOSES[7], DEMO_DOSES[6], DEMO_DOSES[0]];
    expect(nextDose(unsorted)?.time).toBe("19:30");
    const marked = DEMO_DOSES.map((d) => ({ ...d, mark: d.mark ?? { status: "skipped" as const, time: "23:00", author: "вы", already: true } }));
    expect(nextDose(marked)).toBeNull();
    expect(nextDose([])).toBeNull();
  });

  test("addresses: the week is the default", () => {
    expect(homeHref({})).toBe("/");
    expect(homeHref({ pet: "p1" })).toBe("/?pet=p1");
    expect(homeHref({ pet: "p1", calendar: "month" })).toBe("/?pet=p1&calendar=month");
    expect(homeHref({ calendar: "week" })).toBe("/");
    expect(parseCalendarView("month")).toBe("month");
    expect(parseCalendarView("year")).toBe("week");
    expect(parseCalendarView(undefined)).toBe("week");
  });
});

const render = (view: HomeView) => renderToStaticMarkup(createElement(HomeScreen, { view, now: NOW }));
const live = (userId = DEMO_OWNER_ID, calendar: "week" | "month" = "week"): HomeView => ({
  kind: "live",
  data: demoHomeData(TODAY, userId),
  calendar,
});

describe("HomeScreen (frames «Главная» 8:403 and 11:111)", () => {
  test("top to bottom as in the frame", () => {
    const html = render(live());
    const order = [
      "Рони",
      "Медицинская карта",
      "Сканировать выписку",
      "Календарь",
      "Четверг, 17 декабря",
      "Лечение",
      "Здоровье",
      "Приём лекарств",
      "Основная навигация",
    ];
    const positions = order.map((t) => html.indexOf(t));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(html.indexOf("Рони")).toBeLessThan(html.indexOf("Муза"));
    expect(html).toContain(`href="/?pet=${DEMO_MUSE_ID}"`);
    // «Главная» is the active tab.
    expect(html).toMatch(/<a aria-current="page" [^>]*href="\/">/);
  });

  test("medical card: the visit of the course first, past visits after it", () => {
    const html = render(live());
    const visit = addDays(TODAY, -2).split("-");
    const labels = [`${visit[2]}.${visit[1]}.${visit[0].slice(2)}`, "28.09.25", "15.06.25", "24.05.24"];
    const positions = labels.map((l) => html.indexOf(`>${l}</time>`));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(html.match(/>Ветеринар</g)).toHaveLength(4);
  });

  test("the next dose with the buttons, the day of the course and the arrow to «Today» of the pet", () => {
    const html = render(live());
    expect(html).toContain("Следующий приём<br/><time>19:00</time> Трамадол");
    expect(html).toContain("Сегодня 2 день лечения из 10");
    expect(html).toContain(">Принято</span>");
    expect(html).toContain(">Пропущено</span>");
    expect(html).toContain(`href="/today?pet=${DEMO_RONI_ID}"`);
  });

  test("owner sees «+» on «Сканировать выписку»; a helper does not", () => {
    expect(render(live())).toMatch(/<a aria-label="Новый курс" [^>]*href="\/courses\/new">/);
    expect(render(live(HELPER_ID))).not.toContain("Новый курс");
    expect(render(live(HELPER_ID))).not.toContain("Изменить питомца");
  });

  test("week: «Неделя» selected, seven days, today highlighted, course days link to «Today» of the course", () => {
    const html = render(live());
    expect(html).toMatch(/<a aria-current="true" [^>]*href="\/\?pet=[^"]*">.*?Неделя/);
    expect(html).toContain('aria-label="Четверг, 17 декабря, сегодня, день курса"');
    expect(html).toContain('aria-current="date"');
    expect(html).toContain(`href="/today?course=d0000000-0000-4000-8000-000000000011&amp;date=${TODAY}"`);
    // The visit day (two days ago, Tuesday): a dot, not a link (it is before the course).
    expect(html).toContain('role="img" aria-label="Вторник, 15 декабря, приём у врача"');
    expect(html.match(/data-dot="visit"/g)).toHaveLength(1);
    // Course: from yesterday (Wednesday) to Sunday in this week.
    expect(html.match(/data-dot="course"/g)).toHaveLength(5);
  });

  test("month: «Декабрь», a grid of five weeks from Monday, the line before «Лечение»", () => {
    const html = render(live(DEMO_OWNER_ID, "month"));
    expect(html).toContain("Декабрь");
    expect(html.match(/<tr>/g)?.length).toBe(1 + 5);
    expect(html).toContain("border-t border-ink pt-6");
    // The course runs 16–25 December: ten course days.
    expect(html.match(/data-dot="course"/g)).toHaveLength(10);
    expect(html).toMatch(/<a aria-current="true" [^>]*href="\/\?pet=[^"]*calendar=month">.*?Месяц/);
  });

  test("empty and error states", () => {
    const empty = render({ kind: "empty" });
    expect(empty).toContain("Питомцев пока нет");
    expect(empty).toContain('href="/courses/new"');
    const error = render({ kind: "error", retryHref: "/?pet=p1" });
    expect(error).toContain("Не получилось загрузить главную");
    expect(error).toContain('role="alert"');
    expect(error).toContain('href="/?pet=p1"');
  });
});

describe("«Приём лекарств» card", () => {
  const card = (props: Parameters<typeof MedsCard>[0]) => renderToStaticMarkup(createElement(MedsCard, props));

  test("all of today marked — «На сегодня всё отмечено», no buttons", () => {
    const doses = DEMO_DOSES.map((d) => ({ ...d, mark: d.mark ?? { status: "taken" as const, time: "22:04", author: "вы", already: true } }));
    const html = card({ treatment: { kind: "active", courseId: "c", day: 2, total: 10, doses }, todayHref: "/today", newCourseHref: null });
    expect(html).toContain("На сегодня всё отмечено");
    expect(html).toContain("Сегодня 2 день лечения из 10");
    expect(html).not.toContain("Принято");
  });

  test("no course — «Курса пока нет» and «Новый курс» for the owner only", () => {
    const owner = card({ treatment: { kind: "none" }, todayHref: "/today", newCourseHref: "/courses/new" });
    expect(owner).toContain("Курса пока нет");
    expect(owner).toContain('href="/courses/new"');
    const helper = card({ treatment: { kind: "none" }, todayHref: "/today", newCourseHref: null });
    expect(helper).toContain("Курса пока нет");
    expect(helper).not.toContain("Новый курс");
  });

  test("a course that has not started — its start date, no buttons", () => {
    const html = card({ treatment: { kind: "upcoming", courseId: "c", startDate: "2026-12-20" }, todayHref: "/today", newCourseHref: null });
    expect(html).toContain("Курс начнётся 20 декабря");
    expect(html).not.toContain("Принято");
  });
});
