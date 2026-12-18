import { BottomSheet } from "@/components/bottom-sheet";
import { ErrorMessage } from "@/components/error-message";
import { planLines, stageTitle, stageTone, type CoursePlan, type StageTone } from "@/lib/today/plan";

/** What a plan sheet shows: the plan, a read error, or nothing yet (the sheet is closed, the plan is not read). */
export type SheetPlan = CoursePlan | "error" | null;

export interface PlanSheetProps {
  open: boolean;
  closeHref: string;
  petName: string;
  /** Course start "YYYY-MM-DD": stage dates are counted from it. */
  startDate: string;
  plan: SheetPlan;
}

const TONE_CLASSES: Record<StageTone, string> = {
  accent: "bg-accent",
  info: "bg-info",
  neutral: "bg-neutral",
};

export const planReadError = (
  <ErrorMessage tone="danger" title="Не получилось загрузить" description="Закройте шторку и попробуйте ещё раз." />
);

// Sheet «План лечения» of the Figma frame 11:614: description, then stages as coloured blocks
// (yellow, blue, grey by order) with a heading, an optional note and a list with dots and a vertical line.
export function PlanSheet({ open, closeHref, petName, startDate, plan }: PlanSheetProps) {
  return (
    <BottomSheet name="plan" open={open} closeHref={closeHref} title={`План лечения ${petName}`}>
      {plan === "error" ? (
        planReadError
      ) : plan ? (
        <div className="flex flex-col gap-4 text-ink">
          {plan.description && <p className="text-body">{plan.description}</p>}
          {plan.stages.length === 0 ? (
            <p className="text-body text-secondary">Этапов в плане пока нет.</p>
          ) : (
            <ol className="flex flex-col gap-2">
              {plan.stages.map((stage, index) => {
                const lines = planLines(stage.medications);
                return (
                  <li key={stage.id} className={`flex flex-col gap-2 rounded-card p-4 ${TONE_CLASSES[stageTone(index)]}`}>
                    <h3 className="break-words font-display text-heading">{stageTitle(stage, startDate)}</h3>
                    {stage.note && <p className="text-caption">{stage.note}</p>}
                    {lines.length > 0 && (
                      <ul className="flex flex-col pl-2">
                        {lines.map((line, i) => (
                          <li key={line} className="flex gap-2">
                            <span aria-hidden="true" className="flex w-2 shrink-0 flex-col items-center pt-2">
                              <span className="size-2 rounded-pill bg-ink" />
                              {i < lines.length - 1 && <span className="w-px flex-1 bg-ink" />}
                            </span>
                            <span className="min-w-0 flex-1 break-words pb-2 text-body">{line}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      ) : null}
    </BottomSheet>
  );
}
