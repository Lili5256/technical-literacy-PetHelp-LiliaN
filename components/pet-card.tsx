import type { ReactNode } from "react";

// Pet Card from the Figma UI-kit (avatar = first letter while there is no photo).
// The only implementation of the pet card: screens must use it instead of copying the markup (DESIGN.md).
// `children` go below the species line, inside the same card (e.g. the course block on /courses).
export function PetCard({ name, species, children }: { name: string; species: string; children?: ReactNode }) {
  return (
    <section aria-label="Питомец" className="flex flex-col gap-4 rounded-card bg-muted p-4 text-ink">
      <div className="flex min-w-0 items-center gap-4">
        <span
          aria-hidden="true"
          className="flex size-22 shrink-0 items-center justify-center rounded-pill bg-primary font-display text-heading"
        >
          {name.slice(0, 1)}
        </span>
        <p className="min-w-0 truncate font-display text-heading-s sm:text-display">{name}</p>
      </div>
      <div aria-hidden="true" className="h-px bg-secondary" />
      <p className="truncate font-mono text-mono text-secondary">{species}</p>
      {children}
    </section>
  );
}
