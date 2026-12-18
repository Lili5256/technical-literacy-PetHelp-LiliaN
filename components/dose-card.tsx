import { CheckIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { STATE_PREFIX, type DoseCardState, type MarkStatus } from "@/lib/today/doses";

export interface DoseCardProps {
  title: string;
  dose: string;
  /** Scheduled time, "HH:MM". */
  time: string;
  state: DoseCardState;
  /** Who and when marked it: «Уже принято в 09:04 · Анна» (taken / skipped). */
  markNote?: string;
  /** First word of the dose line instead of the state's («Отмечено» when the mark could not be read). */
  prefix?: string;
  /** A button was pressed and the server has not answered yet. */
  pending?: boolean;
  /** Message of a failed mark, already translated (never raw database text). */
  error?: string;
  onMark?: (status: MarkStatus) => void;
}

// Dose Card of the Figma UI-kit (35:37): Upcoming / Current / Taken, plus skipped (no check, «Пропущено»)
// and missed (a past day without a mark). Plain class strings: cn() would drop the text size next to a
// text color (DESIGN.md, known issue).
export function DoseCard({ title, dose, time, state, markNote, prefix, pending = false, error, onMark }: DoseCardProps) {
  const current = state === "current";
  const lead = prefix ?? STATE_PREFIX[state];
  return (
    <article
      className={
        current
          ? "flex flex-col gap-2 rounded-card bg-accent px-4 py-2 text-ink shadow-card"
          : "flex flex-col gap-2 rounded-card border border-info bg-surface px-4 py-2 text-ink shadow-card"
      }
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {state === "taken" && <CheckIcon className="shrink-0" title="Принято" />}
          <h3 className={current ? "min-w-0 truncate text-title font-bold" : "min-w-0 truncate font-display text-label"}>
            {title}
          </h3>
        </div>
        <p className="shrink-0 font-display text-label">
          <time>{time}</time>
        </p>
      </div>
      <div aria-hidden="true" className={current ? "h-px bg-accent-ink" : "h-px bg-info-ink"} />
      <p className={current ? "break-words font-mono text-mono text-accent-ink" : "break-words font-mono text-mono text-info-ink"}>
        {lead ? `${lead} ${dose}` : dose}
      </p>
      {markNote && <p className="text-caption font-semibold text-info-ink">{markNote}</p>}
      {error && (
        <p role="alert" className="text-caption font-semibold text-ink">
          {error}
        </p>
      )}
      {current && (
        <div className="flex gap-2">
          <Button
            type="button"
            variant="tertiary"
            className="min-w-0 flex-1"
            disabled={pending}
            aria-busy={pending || undefined}
            onClick={() => onMark?.("taken")}
          >
            Принято
          </Button>
          <Button
            type="button"
            variant="secondary-strong"
            className="min-w-0 flex-1"
            disabled={pending}
            aria-busy={pending || undefined}
            onClick={() => onMark?.("skipped")}
          >
            Пропущено
          </Button>
        </div>
      )}
    </article>
  );
}
