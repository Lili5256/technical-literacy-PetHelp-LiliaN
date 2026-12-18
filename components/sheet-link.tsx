"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps, MouseEvent } from "react";

/** Fired on window when a SheetLink is pressed: the sheet opens at once, before the server answers. */
export const SHEET_OPEN_EVENT = "pethelp:sheet-open";

// Sheets opened inside the app (by a SheetLink) close with router.back(), so «Назад» does not need two
// presses; a page loaded straight at ?sheet= closes with router.replace (there is nothing to go back to).
let openedInApp: string | null = null;

export function wasOpenedInApp(name: string): boolean {
  return openedInApp === name;
}

export function forgetOpenedInApp(name: string): void {
  if (openedInApp === name) openedInApp = null;
}

type SheetLinkProps = Omit<ComponentProps<typeof Link>, "href"> & {
  /** Address with ?sheet=<name> (openSheetHref). */
  href: string;
  /** Sheet name, as in ?sheet=. */
  name: string;
};

/** A link that opens a bottom sheet without a page load (DESIGN.md «Шторки»). */
export function SheetLink({ href, name, onClick, ...props }: SheetLinkProps) {
  const router = useRouter();

  function open(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    // A new tab or window: leave it to the browser.
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openedInApp = name;
    window.dispatchEvent(new CustomEvent(SHEET_OPEN_EVENT, { detail: name }));
    router.push(href, { scroll: false });
  }

  return <Link href={href} scroll={false} onClick={open} {...props} />;
}
