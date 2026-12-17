import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { markLabel, type DoseMark } from "@/lib/today/doses";

export interface DoseCardProps {
  medication: string;
  dose: string;
  /** Scheduled time, "HH:MM". */
  time: string;
  /** Mark of today. When set, the card is in the "taken" state and has no button. */
  mark?: DoseMark | null;
  /** The dose is marked, but the mark could not be read back (after «Этот приём уже отмечен»). */
  alreadyTaken?: boolean;
  /** The nearest dose not given yet: highlighted card (Dose Card / Current). */
  current?: boolean;
  /** «Дал» was pressed and the server has not answered yet. */
  pending?: boolean;
  /** Message of a failed mark, already translated (never raw database text). */
  error?: string;
  onGive?: () => void;
}

// Dose Card from the Figma UI-kit: Upcoming / Current / Taken.
export function DoseCard({
  medication,
  dose,
  time,
  mark,
  alreadyTaken = false,
  current = false,
  pending = false,
  error,
  onGive,
}: DoseCardProps) {
  const given = Boolean(mark) || alreadyTaken;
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
      {/* Plain class strings: cn would drop the text size next to the color (DESIGN.md, known issue). */}
      {error && (
        <p role="alert" className="text-caption font-semibold text-ink">
          {error}
        </p>
      )}
      {given ? (
        <p className="text-body font-semibold text-info-ink">{mark ? markLabel(mark) : "Уже дано"}</p>
      ) : (
        <Button
          type="button"
          variant={highlighted ? "tertiary" : "default"}
          className="w-full"
          disabled={pending}
          aria-busy={pending || undefined}
          onClick={onGive}
        >
          Дал
        </Button>
      )}
    </article>
  );
}
