// Pet age from the birth date, as on the Pet Card of the design («3 года», «1 год»). Dates are "YYYY-MM-DD".

/** Russian plural form: one (1, 21), few (2–4, 22–24), many (0, 5–20, 25…). */
export function plural(n: number, one: string, few: string, many: string): string {
  const mod100 = n % 100;
  const mod10 = n % 10;
  if (mod100 >= 11 && mod100 <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parse(value: string): { y: number; m: number; d: number } | null {
  const match = DATE.exec(value);
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

/** Full months between the dates. A birthday on a day the month does not have (29.02, 31st) moves to the next day. */
function fullMonths(from: { y: number; m: number; d: number }, to: { y: number; m: number; d: number }): number {
  let months = (to.y - from.y) * 12 + (to.m - from.m);
  if (to.d < from.d) months -= 1;
  return months;
}

/** «3 года», «1 год», «5 месяцев», «меньше месяца»; null for an empty, invalid or future birth date. */
export function petAge(birthDate: string | null | undefined, today: string): string | null {
  if (!birthDate) return null;
  const birth = parse(birthDate);
  const now = parse(today);
  if (!birth || !now || birthDate > today) return null;
  const months = fullMonths(birth, now);
  if (months < 1) return "меньше месяца";
  if (months < 12) return `${months} ${plural(months, "месяц", "месяца", "месяцев")}`;
  const years = Math.floor(months / 12);
  return `${years} ${plural(years, "год", "года", "лет")}`;
}
