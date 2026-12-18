import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ChipBaseProps {
  selected?: boolean;
  className?: string;
  children: ReactNode;
}

type ChipProps =
  /** With href, onClick may take over the click (a view switched on the page; the link works without JavaScript). */
  | (ChipBaseProps & { href: string; onClick?: (event: MouseEvent<HTMLAnchorElement>) => void })
  | (ChipBaseProps & { href?: undefined; onClick?: () => void });

// Outer element = 44px touch zone (UI-kit: «капсула 36 внутри контейнера 44»); the visible 36px capsule is inside.
const zone =
  "inline-flex min-h-11 shrink-0 items-center text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

function Capsule({ selected, children }: { selected: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        "flex h-9 items-center whitespace-nowrap rounded-pill px-4 text-body hover:opacity-90",
        selected && "bg-primary",
      )}
    >
      {children}
    </span>
  );
}

// Chip of the Figma UI-kit (34:38): Default — no fill, Selected — primary.
// With href it is a link (selected → aria-current), otherwise a toggle button (aria-pressed).
export function Chip({ selected = false, className, children, ...rest }: ChipProps) {
  if (rest.href !== undefined) {
    return (
      <Link
        href={rest.href}
        onClick={rest.onClick}
        aria-current={selected ? "true" : undefined}
        className={cn(zone, "rounded-pill", className)}
      >
        <Capsule selected={selected}>{children}</Capsule>
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={rest.onClick}
      className={cn(zone, "rounded-pill", className)}
    >
      <Capsule selected={selected}>{children}</Capsule>
    </button>
  );
}

// Segmented control of the UI-kit (34:39): white 44px capsule with chips. The 4px side inset of the design
// is a white border (spacing 4 is not on the 8/16/24/32 scale).
export function Segmented({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-pill border-x-4 border-surface bg-surface">
      {children}
    </div>
  );
}
