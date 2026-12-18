"use client";

import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { forgetOpenedInApp, SHEET_OPEN_EVENT, wasOpenedInApp } from "@/components/sheet-link";
import { Button } from "@/components/ui/button";
import { duration, easing, reducedMotion } from "@/lib/motion";
import { dragOffset, releaseVelocity, sheetSwipeDecision, TAP_SLOP, VELOCITY_WINDOW, type Sample } from "@/lib/sheet-gesture";

export interface BottomSheetProps {
  /** Sheet name in ?sheet=<name>. */
  name: string;
  /** Decided by the page from ?sheet= (lib/sheet.ts). */
  open: boolean;
  /** Address without ?sheet= (closeSheetHref): closing goes there. */
  closeHref: string;
  title: string;
  /** Empty while the content is not loaded yet (opened by a SheetLink): a skeleton is shown. */
  children?: ReactNode;
}

const CloseSheetContext = createContext<() => void>(() => undefined);

/** Closes the sheet the component is in, exactly as «Закрыть» does (e.g. after a form was saved). */
export function useCloseSheet(): () => void {
  return useContext(CloseSheetContext);
}

/** A link on the page that opens this sheet (?sheet=<name>): focus target after a full page load. */
function openerLink(name: string): HTMLAnchorElement | null {
  for (const link of document.querySelectorAll<HTMLAnchorElement>("a[href*='sheet=']")) {
    if (new URL(link.href).searchParams.get("sheet") === name) return link;
  }
  return null;
}

interface Drag {
  pointerId: number;
  startY: number;
  /** From the handle: always a sheet drag. From the content: only while it is scrolled to the top. */
  fromHandle: boolean;
  dragging: boolean;
  samples: Sample[];
}

// Bottom sheet of the Figma design (frames «Приём», «План лечения», «Рекомендации»): scrim, white panel with
// rounded top corners and a handle. Native <dialog> + showModal(): focus trap, Esc and the top layer come from
// the browser. The address (?sheet=) is the source of truth; a SheetLink opens the sheet at once and the address
// follows. Opening: the panel slides up (CSS, globals.css). Closing (scrim, Esc, «Закрыть», swipe down, browser
// «Назад»): the panel slides down first, then the address changes. With prefers-reduced-motion nothing moves.
export function BottomSheet({ name, open, closeHref, title, children }: BottomSheetProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const leaveWhenOpenRef = useRef(false);
  const titleId = useId();
  // Opened by a SheetLink, the address is not updated yet.
  const [pending, setPending] = useState(false);
  // Closed by the user, the address is not updated yet.
  const [dismissed, setDismissed] = useState(false);
  const shown = (open && !dismissed) || pending;

  useEffect(() => {
    function onOpen(event: Event) {
      if ((event as CustomEvent<string>).detail === name) {
        setDismissed(false);
        setPending(true);
      }
    }
    window.addEventListener(SHEET_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(SHEET_OPEN_EVENT, onOpen);
  }, [name]);

  // The address caught up: it is the source again.
  useEffect(() => {
    if (open) {
      setPending(false);
      // Closed before the address had ?sheet=: leave it now.
      if (leaveWhenOpenRef.current) {
        leaveWhenOpenRef.current = false;
        leave();
      }
    } else {
      setDismissed(false);
      forgetOpenedInApp(name);
    }
  }, [open, name]);

  // Focus return: the last focused element outside the dialog, otherwise the link that opens this sheet.
  useEffect(() => {
    function remember(event: FocusEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && !dialogRef.current?.contains(target)) returnFocusRef.current = target;
    }
    document.addEventListener("focusin", remember);
    return () => document.removeEventListener("focusin", remember);
  }, []);

  function finishClose() {
    const dialog = dialogRef.current;
    if (!dialog?.open) return;
    dialog.close();
    if (panelRef.current) panelRef.current.style.translate = "";
    const remembered = returnFocusRef.current;
    const target = remembered?.isConnected ? remembered : openerLink(name);
    target?.focus();
  }

  /** Slides the panel down from where it is now and fades the scrim; resolves when done. */
  function animateOut(): Promise<void> {
    const dialog = dialogRef.current;
    const panel = panelRef.current;
    if (!dialog || !panel || reducedMotion()) return Promise.resolve();
    const from = panel.style.translate || "0 0";
    const timing = { duration: duration("medium"), easing: easing("exit"), fill: "forwards" as const };
    const animations = [panel.animate([{ translate: from }, { translate: "0 100%" }], timing)];
    try {
      animations.push(dialog.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, pseudoElement: "::backdrop" }));
    } catch {
      // ::backdrop animation is not supported: the scrim disappears with the dialog.
    }
    return Promise.all(animations.map((a) => a.finished)).then(
      () => animations.forEach((a) => a.cancel()),
      () => undefined,
    );
  }

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (shown && !dialog.open) {
      if (panelRef.current) panelRef.current.style.translate = "";
      dialog.showModal();
      if (contentRef.current) contentRef.current.scrollTop = 0;
    } else if (!shown && dialog.open) {
      // The address changed without the user closing here (browser «Назад»): animate, then close.
      void animateOut().then(finishClose);
    }
    // animateOut and finishClose read refs only.
  }, [shown]);

  /** User closing: animate out, close, then change the address (back if opened in the app). */
  function requestClose() {
    if (dismissed) return;
    setDismissed(true);
    setPending(false);
    void animateOut().then(() => {
      finishClose();
      if (open) leave();
      else leaveWhenOpenRef.current = true; // the SheetLink navigation has not arrived yet
    });
  }

  /** Address without ?sheet=: back in history when the sheet was opened in the app, otherwise replace. */
  function leave() {
    if (wasOpenedInApp(name)) {
      forgetOpenedInApp(name);
      router.back();
    } else {
      router.replace(closeHref, { scroll: false });
    }
  }

  function snapBack() {
    const panel = panelRef.current;
    if (!panel) return;
    const from = panel.style.translate || "0 0";
    panel.style.translate = "";
    if (!reducedMotion()) {
      panel.animate([{ translate: from }, { translate: "0 0" }], { duration: duration("short"), easing: easing("move") });
    }
  }

  // ---- Swipe down (pointer events: finger and mouse alike) ----

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const fromHandle = (event.target as HTMLElement).closest("[data-sheet-handle]") !== null;
    const content = contentRef.current;
    if (!fromHandle && content && content.scrollTop > 0) return;
    // Buttons and links in the header keep their own presses.
    if (!fromHandle && (event.target as HTMLElement).closest("button, a, input, select, textarea")) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      fromHandle,
      dragging: false,
      samples: [{ y: event.clientY, t: event.timeStamp }],
    };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const panel = panelRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !panel) return;
    const dy = event.clientY - drag.startY;
    if (!drag.dragging) {
      if (!drag.fromHandle && dy < -TAP_SLOP) {
        dragRef.current = null; // scrolling the content up
        return;
      }
      if (dy < TAP_SLOP) return;
      drag.dragging = true;
      panel.setPointerCapture(event.pointerId);
    }
    drag.samples = [...drag.samples, { y: event.clientY, t: event.timeStamp }].filter(
      (s) => event.timeStamp - s.t <= VELOCITY_WINDOW * 2,
    );
    panel.style.translate = `0 ${dragOffset(drag.startY, event.clientY)}px`;
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const panel = panelRef.current;
    dragRef.current = null;
    if (!drag?.dragging || drag.pointerId !== event.pointerId || !panel) return;
    const offset = dragOffset(drag.startY, event.clientY);
    const samples = [...drag.samples, { y: event.clientY, t: event.timeStamp }];
    const decision = sheetSwipeDecision(offset, panel.getBoundingClientRect().height, releaseVelocity(samples));
    if (decision === "close") requestClose();
    else snapBack();
  }

  function onPointerCancel() {
    if (dragRef.current?.dragging) snapBack();
    dragRef.current = null;
  }

  // Touch on the content: once the content is at the top and the finger moves down, the page must not scroll
  // or pull-to-refresh; the sheet takes the gesture (non-passive listener, React ones are passive).
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    function onTouchMove(event: TouchEvent) {
      const drag = dragRef.current;
      if (!drag) return;
      const dy = event.touches[0].clientY - drag.startY;
      if (drag.dragging || drag.fromHandle || dy > 0) event.preventDefault();
    }
    panel.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => panel.removeEventListener("touchmove", onTouchMove);
  }, []);

  const empty = children == null || children === false;
  return (
    <dialog
      ref={dialogRef}
      data-sheet={name}
      aria-labelledby={titleId}
      aria-busy={empty || undefined}
      onCancel={(event) => {
        // Esc: animate out and change the address, so open state has one source.
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        // A click on the dialog element itself is a click on the scrim (the panel covers the rest).
        if (event.target === event.currentTarget) requestClose();
      }}
      className="m-0 mt-auto max-h-5/6 w-full flex-col overscroll-contain open:flex max-w-none bg-transparent p-0 backdrop:bg-scrim md:mx-auto md:max-w-xl"
    >
      <div
        ref={panelRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        className="flex min-h-0 flex-1 flex-col rounded-t-sheet bg-surface text-ink"
      >
        <div className="flex flex-col items-center gap-2 px-4">
          {/* Drag zone of the handle: full width, 24 high; the page under it never scrolls (touch-none). */}
          <div data-sheet-handle="" aria-hidden="true" className="flex h-6 w-full cursor-grab touch-none items-center justify-center">
            <span className="h-1 w-24 rounded-pill bg-neutral" />
          </div>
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
        <div
          ref={contentRef}
          className="min-h-0 touch-pan-y overflow-y-auto overscroll-contain px-4 pt-4 pb-8"
        >
          {empty ? (
            <div className="flex flex-col gap-4">
              <p className="sr-only">Загружаем</p>
              <div aria-hidden="true" className="h-24 rounded-card bg-muted" />
              <div aria-hidden="true" className="h-48 rounded-card bg-muted" />
            </div>
          ) : (
            <CloseSheetContext.Provider value={requestClose}>{children}</CloseSheetContext.Provider>
          )}
        </div>
      </div>
    </dialog>
  );
}
