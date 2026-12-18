import type { CourseRole } from "@/lib/course-roles";

export type PetSpecies = "cat" | "dog" | "other";

export const PET_SPECIES: readonly PetSpecies[] = ["cat", "dog", "other"];

export const SPECIES_LABELS: Record<PetSpecies, string> = {
  cat: "Кот",
  dog: "Собака",
  other: "Другое",
};

export function isPetSpecies(value: unknown): value is PetSpecies {
  return PET_SPECIES.some((s) => s === value);
}

/** Medication as stored; doseTime is "HH:MM". */
export interface Medication {
  id: string;
  name: string;
  dose: string;
  doseTime: string;
}

/** Course as shown in the list and on the course page. Dates are "YYYY-MM-DD". */
export interface Course {
  id: string;
  title: string;
  /** Pet of the course (pets table); petName and petSpecies are read from it. */
  petId: string;
  petName: string;
  petSpecies: PetSpecies;
  startDate: string;
  endDate: string;
  role: CourseRole;
  medications: Medication[];
}

/** Form values (strings as typed). A medication without id is new. */
export interface MedicationInput {
  id?: string;
  name: string;
  dose: string;
  doseTime: string;
}

export interface CourseInput {
  petName: string;
  petSpecies: string;
  title: string;
  startDate: string;
  endDate: string;
  medications: MedicationInput[];
}

/** Field errors keyed by field name; medication fields as "medications.<index>.<field>". */
export type CourseFieldErrors = Partial<Record<string, string>>;

export interface CourseFormState {
  values: CourseInput;
  fieldErrors: CourseFieldErrors;
  formError: string | null;
}
