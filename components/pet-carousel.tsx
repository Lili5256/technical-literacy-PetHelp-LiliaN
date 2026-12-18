import { PetCard, type PetCardProps } from "@/components/pet-card";
import { cn } from "@/lib/utils";

export interface CarouselPet extends Omit<PetCardProps, "children" | "today"> {
  id: string;
}

// Pet carousel of the frames «Главная» and «Сегодня»: horizontal scroll, the next card peeks from the right.
// Data comes through props (href selects the pet, editHref shows the pencil); the list is focusable,
// so it can be scrolled from the keyboard.
export function PetCarousel({ pets, today }: { pets: CarouselPet[]; today?: string }) {
  const single = pets.length === 1;
  return (
    <ul
      aria-label="Питомцы"
      tabIndex={0}
      className="flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:outline-primary"
    >
      {pets.map(({ id, ...pet }) => (
        <li key={id} className={cn("min-w-0 shrink-0 snap-start", single ? "basis-full" : "basis-5/6")}>
          <PetCard {...pet} today={today} />
        </li>
      ))}
    </ul>
  );
}
