// Demo header for /today?state=loading|empty|error (the database is not queried in demo states).
// Matches the seed course of the Figma design (supabase/seed.sql, spec 013): Рони was born 3 years ago.
import type { PetSex } from "@/lib/courses/types";

/** Same day and month, `years` years earlier ("YYYY-MM-DD"); 29.02 → 28.02 in a common year. */
function yearsBefore(today: string, years: number): string {
  const [y, m, d] = today.split("-").map(Number);
  const date = new Date(Date.UTC(y - years, m - 1, d));
  if (date.getUTCMonth() !== m - 1) date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
}

export function demoCourse(today: string) {
  return {
    petName: "Рони",
    petSpecies: "Собака",
    petBreed: "Бернский зенненхунд",
    petBirthDate: yearsBefore(today, 3),
    petSex: "male" as PetSex,
    title: "Лечение Рони",
    progress: "День 2 из 10",
  };
}
