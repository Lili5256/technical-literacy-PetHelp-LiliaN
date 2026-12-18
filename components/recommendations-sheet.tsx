import { BottomSheet } from "@/components/bottom-sheet";
import { planReadError, type SheetPlan } from "@/components/plan-sheet";
import { recommendationBlocks } from "@/lib/today/plan";

export interface RecommendationsSheetProps {
  open: boolean;
  closeHref: string;
  plan: SheetPlan;
}

// Sheet «Рекомендации» of the Figma frame 11:701: recommendations text, the red «go to the vet now» block,
// the follow-up visit. Empty fields are not shown; with all of them empty — «Рекомендаций пока нет».
export function RecommendationsSheet({ open, closeHref, plan }: RecommendationsSheetProps) {
  const blocks = plan && plan !== "error" ? recommendationBlocks(plan) : [];
  return (
    <BottomSheet name="recommendations" open={open} closeHref={closeHref} title="Рекомендации">
      {plan === "error" ? (
        planReadError
      ) : plan ? (
        blocks.length === 0 ? (
          <p className="text-body text-secondary">Рекомендаций пока нет.</p>
        ) : (
          <div className="flex flex-col gap-4 text-ink">
            {blocks.map((block) =>
              block.kind === "warning" ? (
                <div key={block.kind} className="rounded-card border-2 border-danger bg-danger-soft p-4">
                  <h3 className="sr-only">Когда срочно к врачу</h3>
                  <p className="whitespace-pre-line text-body">{block.text}</p>
                </div>
              ) : (
                <p key={block.kind} className="whitespace-pre-line text-body">
                  {block.text}
                </p>
              ),
            )}
          </div>
        )
      ) : null}
    </BottomSheet>
  );
}
