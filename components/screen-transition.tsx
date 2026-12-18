import type { ReactNode } from "react";
import { ViewTransition } from "@/components/view-transition";

/** Transition type of tab bar links (components/tab-bar.tsx): only a tab switch changes the screen softly. */
export const TAB_TRANSITION = "tab";

// Soft screen change between tabs (spec 017): the old screen fades out, the new one fades in and rises 8.
// Only navigations with the "tab" type animate; ?sheet, ?date, ?stack, ?pet and browser «Назад» swap instantly
// (default "none"). Without View Transitions support in the browser the swap is instant, without errors.
// Wraps the <main> of a screen, not the tab bar (it has its own name and stays put).
export function ScreenTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ [TAB_TRANSITION]: "screen-tab", default: "none" }}
      exit={{ [TAB_TRANSITION]: "screen-tab", default: "none" }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
