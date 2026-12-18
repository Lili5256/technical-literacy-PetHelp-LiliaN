import * as React from "react";
import type { ReactNode, ViewTransitionProps } from "react";

function Passthrough({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}

/**
 * React's <ViewTransition> (bundled with Next 16). Where React has no ViewTransition (React 19.2 in unit
 * tests) its children render as they are: no animation, no error (spec 017).
 */
export const ViewTransition: React.ComponentType<ViewTransitionProps> =
  (React as { ViewTransition?: React.ComponentType<ViewTransitionProps> }).ViewTransition ?? Passthrough;
