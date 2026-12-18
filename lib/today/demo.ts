// Demo header for /today?state=loading|empty|error (the database is not queried in demo states).
// Matches the seed course of the Figma design (supabase/seed.sql, spec 013).
export const demoCourse = {
  petName: "Рони",
  petSpecies: "Собака",
  title: "Лечение Рони",
  progress: "День 2 из 10",
} as const;
