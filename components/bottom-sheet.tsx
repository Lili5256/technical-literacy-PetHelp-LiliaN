"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export interface BottomSheetProps {
  /** Sheet name in ?sheet=<name>. */
  name: string;
  /** Decided by the page from ?sheet= (lib/sheet.ts). */
  open: boolean;
  /** Address without ?sheet= (closeSheetHref): closing goes there. */
  closeHref: string;
  title: string;
  children: ReactNode;
}

// Bottom sheet of the Figma design (frames «Приём», «План лечения», «Рекомендации»): scrim, white panel with
// rounded top corners and a handle. Native <dialog> + showModal(): focus trap, Esc and the top layer come from the browser.
// Opened and closed only through the address (?sheet=), so any sheet can be opened by a link and the browser
// «Back» button closes it.
/** A link on the page that opens this sheet (?sheet=<name>): focus target after a full page load. */
function openerLink(name: string): HTMLAnchorElement | null {
  for (const link of document.querySelectorAll<HTMLAnchorElement>("a[href*='sheet=']")) {
    if (new URL(link.href).searchParams.get("sheet") === name) return link;
  }
  return null;
}

export function BottomSheet({ name, open, closeHref, title, children }: BottomSheetProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();

  // Focus return: the last focused element outside the dialog (opened without a page load), otherwise
  // the link that opens this sheet (plain <a> links reload the page, so the opener is not known).
  useEffect(() => {
    function remember(event: FocusEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && !dialogRef.current?.contains(target)) returnFocusRef.current = target;
    }
    document.addEventListener("focusin", remember);
    return () => document.removeEventListener("focusin", remember);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      const remembered = returnFocusRef.current;
      const target = remembered?.isConnected ? remembered : openerLink(name);
      target?.focus();
    }
  }, [open, name]);

  function requestClose() {
    router.replace(closeHref, { scroll: false });
  }

  return (
    <dialog
      ref={dialogRef}
      data-sheet={name}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // Esc: keep the dialog open until the address changes, so open state has one source.
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        // A click on the dialog element itself is a click on the scrim (the panel covers the rest).
        if (event.target === event.currentTarget) requestClose();
      }}
      className="m-0 mt-auto max-h-5/6 w-full flex-col open:flex max-w-none bg-transparent p-0 backdrop:bg-scrim md:mx-auto md:max-w-xl"
    >
      <div className="flex min-h-0 flex-1 flex-col rounded-t-sheet bg-surface text-ink">
        <div className="flex flex-col items-center gap-2 px-4 pt-2">
          <span aria-hidden="true" className="h-1 w-24 rounded-pill bg-neutral" />
          {/* The row wraps: a long title keeps whole words, «Закрыть» moves under it to the right. */}
          <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 id={titleId} className="min-w-0 break-words text-title font-bold">
              {title}
            </h2>
            <Button type="button" variant="tertiary" onClick={requestClose} className="ml-auto">
              Закрыть
            </Button>
          </div>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-8">{children}</div>
      </div>
    </dialog>
  );
}
