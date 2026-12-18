// Addresses of /today: the screen keeps its state in the URL (?course, ?pet, ?date, ?stack).

export interface TodayLinkQuery {
  course?: string;
  pet?: string;
  date?: string;
  stack?: "open";
}

/** "/today?course=…&pet=…&date=…&stack=open", empty values left out (order fixed for stable links). */
export function todayHref(query: TodayLinkQuery): string {
  const params = new URLSearchParams();
  for (const key of ["course", "pet", "date", "stack"] as const) {
    const value = query[key];
    if (value) params.set(key, value);
  }
  const search = params.toString();
  return search ? `/today?${search}` : "/today";
}
