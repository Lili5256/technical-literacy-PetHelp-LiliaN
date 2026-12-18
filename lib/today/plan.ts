// Treatment plan and recommendations sheets of /today (Figma «План лечения» 11:614, «Рекомендации» 11:701).
// Pure helpers, unit-tested.
import { byTime } from "@/lib/courses/schedule";
import type { Medication } from "@/lib/courses/types";
import { addDays } from "@/lib/today/day";

/** A plan stage with its medications (one row per dose of the day). */
export interface PlanStage {
  id: string;
  dayFrom: number;
  dayTo: number;
  note: string | null;
  medications: Medication[];
}

/** Plan and recommendation fields of a course (courses.*). */
export interface CoursePlan {
  description: string | null;
  stages: PlanStage[];
  recommendations: string | null;
  warningSigns: string | null;
  followUp: string | null;
}

/** «1 раз», «2 раза», «5 раз», «21 раз» … в сутки. */
export function timesPerDay(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  const word = mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? "раза" : "раз";
  return `${count} ${word} в сутки`;
}

/**
 * Lines of a stage: doses with the same name, dose and kind become one line «… N раз в сутки».
 * A feeding reads «Дробное кормление <name> <dose> …»; the note goes in brackets at the end.
 * Feeding goes first (as in the frame), then medications by the time of their first dose.
 */
export function planLines(medications: Medication[]): string[] {
  const groups = new Map<string, { first: Medication; count: number; note: string | null }>();
  for (const m of byTime(medications)) {
    const kind = m.kind ?? "medication";
    const key = JSON.stringify([kind, m.name.trim(), m.dose.trim()]);
    const group = groups.get(key);
    const note = m.note?.trim() || null;
    if (group) {
      group.count += 1;
      group.note ??= note;
    } else {
      groups.set(key, { first: m, count: 1, note });
    }
  }
  const ordered = [...groups.values()].sort(
    (a, b) => Number(b.first.kind === "feeding") - Number(a.first.kind === "feeding"),
  );
  return ordered.map(({ first, count, note }) => {
    const what = `${first.name.trim()} ${first.dose.trim()}`;
    const line = `${first.kind === "feeding" ? `Дробное кормление ${what}` : what} ${timesPerDay(count)}`;
    return note ? `${line} (${note})` : line;
  });
}

const MONTHS = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

function dayMonth(isoDate: string): { day: number; month: string } {
  const [, m, d] = isoDate.split("-").map(Number);
  return { day: d, month: MONTHS[m - 1] };
}

/**
 * Stage heading with dates counted from the course start (day 1 = start date):
 * «1-3 день (9-11 декабря)», «4 день (12 декабря)», «1-3 день (30 ноября – 2 декабря)».
 */
export function stageTitle(stage: Pick<PlanStage, "dayFrom" | "dayTo">, startDate: string): string {
  const from = dayMonth(addDays(startDate, stage.dayFrom - 1));
  const to = dayMonth(addDays(startDate, stage.dayTo - 1));
  if (stage.dayFrom === stage.dayTo) return `${stage.dayFrom} день (${from.day} ${from.month})`;
  const dates =
    from.month === to.month ? `${from.day}-${to.day} ${to.month}` : `${from.day} ${from.month} – ${to.day} ${to.month}`;
  return `${stage.dayFrom}-${stage.dayTo} день (${dates})`;
}

export type StageTone = "accent" | "info" | "neutral";

const TONES: readonly StageTone[] = ["accent", "info", "neutral"];

/** Stage colour by its position (0-based), as in the frame: yellow, blue, grey, then again from yellow. */
export function stageTone(index: number): StageTone {
  return TONES[((index % TONES.length) + TONES.length) % TONES.length];
}

export type RecommendationKind = "text" | "warning" | "follow_up";

/** Non-empty blocks of the recommendations sheet in the frame order; empty list — «Рекомендаций пока нет». */
export function recommendationBlocks(
  plan: Pick<CoursePlan, "recommendations" | "warningSigns" | "followUp">,
): { kind: RecommendationKind; text: string }[] {
  const blocks: { kind: RecommendationKind; text: string | null }[] = [
    { kind: "text", text: plan.recommendations },
    { kind: "warning", text: plan.warningSigns },
    { kind: "follow_up", text: plan.followUp },
  ];
  return blocks.flatMap(({ kind, text }) => (text?.trim() ? [{ kind, text: text.trim() }] : []));
}
