import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface ErrorMessageProps {
  title: string;
  /** Optional (Error Message / Show description). */
  description?: string;
  /** One full-width action (Error Message / Buttons = One). */
  action?: ReactNode;
  /** danger — error (UI-kit); neutral — empty state, same structure without red. */
  tone?: "danger" | "neutral";
}

// Error Message from the Figma UI-kit: Title, Description, Buttons = None | One.
export function ErrorMessage({ title, description, action, tone = "danger" }: ErrorMessageProps) {
  return (
    <section
      role={tone === "danger" ? "alert" : undefined}
      className={cn(
        "flex flex-col gap-2 rounded-card p-4 text-ink",
        tone === "danger" ? "border-2 border-danger bg-danger-soft" : "border border-line bg-surface",
      )}
    >
      <h2 className="text-body font-bold">{title}</h2>
      {description && <p className="text-body">{description}</p>}
      {action && <div className="mt-2 flex flex-col">{action}</div>}
    </section>
  );
}
