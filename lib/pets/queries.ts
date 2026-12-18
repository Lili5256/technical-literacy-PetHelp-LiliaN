// Pet reads through the server Supabase client (user's session, RLS: own pets and pets of shared courses).
import { isPetSex, isPetSpecies, type PetSex, type PetSpecies } from "@/lib/courses/types";
import { createClient } from "@/lib/supabase/server";

export interface Pet {
  id: string;
  name: string;
  species: PetSpecies;
  breed: string | null;
  /** "YYYY-MM-DD" or null. */
  birthDate: string | null;
  sex: PetSex | null;
  /** pets.owner_id: the owner adds courses; a helper only sees the pet through a shared course. */
  ownerId: string;
}

interface PetDbRow {
  id: string;
  name: string;
  species: string;
  breed: string | null;
  birth_date: string | null;
  sex: string | null;
  owner_id: string;
}

/** Pets the user can see, by name; null on a read error. */
export async function listMyPets(): Promise<Pet[] | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase.from("pets").select("id, name, species, breed, birth_date, sex, owner_id").order("name");
  if (error || !data) return null;
  return (data as PetDbRow[])
    .filter((row) => isPetSpecies(row.species))
    .map((row) => ({
      id: row.id,
      name: row.name,
      species: row.species as PetSpecies,
      breed: row.breed?.trim() || null,
      birthDate: row.birth_date,
      sex: isPetSex(row.sex) ? row.sex : null,
      ownerId: row.owner_id,
    }));
}
