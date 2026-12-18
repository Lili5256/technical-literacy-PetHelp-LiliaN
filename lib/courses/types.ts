import type { CourseRole } from "@/lib/course-roles";

export type PetSpecies = "cat" | "dog" | "other";

export const PET_SPECIES: readonly PetSpecies[] = ["cat", "dog", "other"];

export const SPECIES_LABELS: Record<PetSpecies, string> = {
  cat: "Кот",
  dog: "Собака",
  other: "Другое",
};

export type PetSex = "male" | "female";

export function isPetSex(value: unknown): value is PetSex {
  return value === "male" || value === "female";
}

export function isPetSpecies(value: unknown): value is PetSpecies {
  return PET_SPECIES.some((s) => s === value);
}

export type MedicationKind = "medication" | "feeding";

/** Medication as stored; doseTime is "HH:MM". kind and note are read only where the screen needs them. */
export interface Medication {
  id: string;
  name: string;
  dose: string;
  doseTime: string;
  /** medications.kind; "medication" when not read. */
  kind?: MedicationKind;
  /** medications.note («с едой», «натощак»). */
  note?: string | null;
}

/** Course as shown in the list and on the course page. Dates are "YYYY-MM-DD". */
export interface Course {
  id: string;
  title: string;
  /** Pet of the course (pets table); petName and petSpecies are read from it. */
  petId: string;
  petName: string;
  petSpecies: PetSpecies;
  petBreed: string | null;
  /** "YYYY-MM-DD" or null. */
  petBirthDate: string | null;
  petSex: PetSex | null;
  startDate: string;
  endDate: string;
  /** courses.visit_date (medical card), "YYYY-MM-DD"; read only by the course list. */
  visitDate?: string | null;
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
