import type { Course } from "@/lib/courses/types";

// 17.12.2026 12:00 in Moscow (09:00 UTC).
export const NOW = new Date(Date.UTC(2026, 11, 17, 9, 0));

export const barsik: Course = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Лечение Барсика",
  petId: "33333333-3333-4333-8333-333333333333",
  petName: "Барсик",
  petSpecies: "cat",
  petBreed: null,
  petBirthDate: null,
  petSex: null,
  startDate: "2026-12-16",
  endDate: "2026-12-25",
  role: "owner",
  medications: [
    { id: "m1", name: "Синулокс", dose: "250 мг, 1 таблетка", doseTime: "09:00" },
    { id: "m2", name: "Мелоксидил", dose: "0,5 мл", doseTime: "14:00" },
    { id: "m3", name: "Синулокс", dose: "250 мг, 1 таблетка", doseTime: "21:00" },
  ],
};

export const roni: Course = {
  id: "22222222-2222-4222-8222-222222222222",
  title: "Лечение Рони",
  petId: "44444444-4444-4444-8444-444444444444",
  petName: "Рони",
  petSpecies: "dog",
  petBreed: null,
  petBirthDate: null,
  petSex: null,
  startDate: "2026-12-13",
  endDate: "2026-12-26",
  role: "helper",
  medications: [{ id: "m4", name: "Трамадол", dose: "50 мг", doseTime: "19:00" }],
};
