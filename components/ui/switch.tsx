import { cn } from "@/lib/utils";

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** id of the visible label (aria-labelledby). */
  labelledBy: string;
  /** id of the description under the label (aria-describedby). */
  describedBy?: string;
  disabled?: boolean;
}

// Switch of the frame «Профиль» (71:373, track 63 × 27, thumb 37 × 21). Not in the UI-kit: built from tokens —
// track 64 × 28, thumb 32 × 20 inside a transparent 4px border (as Segmented: spacing 4 is not on the scale).
// Off — neutral track, on — primary; the thumb moves with translate (--duration-short / --ease-move),
// instantly with prefers-reduced-motion. The button itself is the 44px touch zone.
export function Switch({ checked, onCheckedChange, labelledBy, describedBy, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className="flex min-h-11 shrink-0 items-center rounded-pill focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait"
    >
      <span
        aria-hidden="true"
        className={cn("flex h-7 w-16 items-center rounded-pill border-4 border-transparent hover:opacity-90", checked ? "bg-primary" : "bg-neutral")}
      >
        <span
          className={cn(
            "h-5 w-8 rounded-pill bg-surface transition-transform duration-(--duration-short) ease-(--ease-move) motion-reduce:transition-none",
            checked && "translate-x-6",
          )}
        />
      </span>
    </button>
  );
}
