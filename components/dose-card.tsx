import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface DoseCardProps {
  medication: string;
  dose: string;
  /** Scheduled time, "HH:MM". */
  time: string;
  /** Time the dose was given, "HH:MM". When set, the card is in the "taken" state. */
  givenAt?: string;
  /** The nearest dose not given yet: highlighted card (Dose Card / Current). */
  current?: boolean;
  onGive?: () => void;
}

// Dose Card from the Figma UI-kit: Upcoming / Current / Taken.
export function DoseCard({ medication, dose, time, givenAt, current = false, onGive }: DoseCardProps) {
  const given = givenAt !== undefined;
  const highlighted = current && !given;
  return (
    <article
      className={cn(
        "flex flex-col gap-2 rounded-card p-4 text-ink",
        highlighted ? "bg-accent" : "border border-line bg-surface shadow-card",
      )}
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {given && (
            <span
              aria-hidden="true"
              className="flex size-6 shrink-0 items-center justify-center rounded-pill bg-success text-surface"
            >
              <svg viewBox="0 0 24 24" fill="none" className="size-4">
                <path d="M6 12.5l4 4L18 8.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          )}
          <h2 className={cn("truncate", highlighted ? "text-title font-bold" : "font-display text-label")}>
            {medication}
          </h2>
        </div>
        <p className="shrink-0 font-display text-label">{time}</p>
      </div>
      <div aria-hidden="true" className={cn("h-px", highlighted ? "bg-accent-ink" : "bg-info-ink")} />
      <p className={cn("truncate font-mono text-mono", highlighted ? "text-accent-ink" : "text-info-ink")}>{dose}</p>
      {given ? (
        <p className="text-body font-semibold text-info-ink">Дано в {givenAt}</p>
      ) : (
        <Button type="button" variant={highlighted ? "tertiary" : "default"} className="w-full" onClick={onGive}>
          Дал
        </Button>
      )}
    </article>
  );
}
