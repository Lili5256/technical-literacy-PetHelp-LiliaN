import Link from "next/link";
import type { ReactNode } from "react";
import { FemaleIcon, MaleIcon, PencilIcon } from "@/components/icons";
import { moscowNow } from "@/lib/courses/schedule";
import type { PetSex } from "@/lib/courses/types";
import { petAge } from "@/lib/pets/age";

export interface PetCardProps {
  name: string;
  /** Species label («Собака»): shown when there is no breed. */
  species: string;
  breed?: string | null;
  birthDate?: string | null;
  sex?: PetSex | null;
  /** Moscow date "YYYY-MM-DD" for the age; today by default. */
  today?: string;
  /** Edit link: the pencil is shown only when it is passed (owner only — the page decides). */
  editHref?: string;
  /** The whole card is a link (the name link is stretched over the card; the pencil stays above it). */
  href?: string;
  /** With href: the card is the selected one (aria-current). */
  selected?: boolean;
  children?: ReactNode;
}

const SEX_LABELS: Record<PetSex, string> = { male: "самец", female: "самка" };

// Pet Card of the Figma UI-kit (38:22): avatar (first letter while there is no photo), name, line,
// breed · age · sex, pencil for the owner. The only implementation of the pet card (DESIGN.md).
// `children` go below the info line, inside the same card (e.g. the course block on /courses).
export function PetCard({
  name,
  species,
  breed,
  birthDate,
  sex,
  today,
  editHref,
  href,
  selected = false,
  children,
}: PetCardProps) {
  const age = petAge(birthDate, today ?? moscowNow(new Date()).date);
  const SexIcon = sex === "male" ? MaleIcon : sex === "female" ? FemaleIcon : null;
  return (
    <section aria-label="Питомец" className="relative flex flex-col gap-4 rounded-card bg-muted p-4 text-ink">
      <div className="flex min-w-0 items-center gap-4">
        <span
          aria-hidden="true"
          className="flex size-22 shrink-0 items-center justify-center rounded-pill bg-primary font-display text-heading"
        >
          {name.slice(0, 1)}
        </span>
        <p className="min-w-0 flex-1 truncate font-display text-display">
          {href ? (
            <Link
              href={href}
              scroll={false}
              aria-current={selected ? "true" : undefined}
              className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-primary"
            >
              {name}
            </Link>
          ) : (
            name
          )}
        </p>
        {editHref && (
          <Link
            href={editHref}
            aria-label="Изменить питомца"
            className="relative z-10 flex size-11 shrink-0 items-center justify-center self-start rounded-pill focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="flex size-9 items-center justify-center rounded-pill bg-surface hover:opacity-90">
              <PencilIcon />
            </span>
          </Link>
        )}
      </div>
      <div aria-hidden="true" className="h-px bg-secondary" />
      <p className="flex min-w-0 items-center gap-4 font-mono text-mono text-secondary">
        <span className="min-w-0 truncate">{breed || species}</span>
        {age && <span className="shrink-0 whitespace-nowrap">{age}</span>}
        {SexIcon && sex && <SexIcon className="shrink-0" title={SEX_LABELS[sex]} />}
      </p>
      {children}
    </section>
  );
}
