"use client";

import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { duration, easing, reducedMotion } from "@/lib/motion";

export interface StackItem {
  id: string;
  card: ReactNode;
}

// Offsets of the layers under the top card: 8, 16, 24, 32 px (spacing scale), at most four.
const LAYER_SHIFT = ["translate-y-2", "translate-y-4", "translate-y-6", "translate-y-8"];
const STACK_PADDING = ["", "pb-2", "pb-4", "pb-6", "pb-8"];

/** Shift of card i from its place in the list to its place in the stack (the layer offset, at most 32). */
function stackShift(items: HTMLElement[]): number[] {
  const top = items[0]?.offsetTop ?? 0;
  return items.map((el, i) => top + 8 * Math.min(i, LAYER_SHIFT.length) - el.offsetTop);
}

// Marked doses of the Figma frames «Сегодня» (stack collapsed) and «Сегодня 2» (list, ?stack=open).
// Pressing the stack opens the list, «Свернуть» collapses it; the address follows (router.replace), and
// without JavaScript both are plain links. The cards slide between the stack and the list (FLIP with
// element.animate); with prefers-reduced-motion: reduce there is no animation.
export function DoseStack({
  items,
  open: openProp,
  openHref,
  closeHref,
}: {
  items: StackItem[];
  open: boolean;
  openHref: string;
  closeHref: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(openProp);
  const listRef = useRef<HTMLUListElement>(null);
  const animateOpen = useRef(false);

  useEffect(() => setOpen(openProp), [openProp]);

  // Expanding: the list is rendered, cards start at their stack places and slide down.
  useLayoutEffect(() => {
    if (!open || !animateOpen.current || !listRef.current) return;
    animateOpen.current = false;
    const cards = [...listRef.current.children] as HTMLElement[];
    stackShift(cards).forEach((shift, i) => {
      cards[i].animate([{ transform: `translateY(${shift}px)` }, { transform: "none" }], {
        duration: duration("medium"),
        easing: easing("move"),
      });
    });
  }, [open]);

  function expand(event: MouseEvent) {
    event.preventDefault();
    animateOpen.current = !reducedMotion();
    setOpen(true);
    router.replace(openHref, { scroll: false });
  }

  function collapse(event: MouseEvent) {
    event.preventDefault();
    const finish = () => {
      setOpen(false);
      router.replace(closeHref, { scroll: false });
    };
    const cards = listRef.current ? ([...listRef.current.children] as HTMLElement[]) : [];
    if (reducedMotion() || cards.length === 0) return finish();
    const animations = stackShift(cards).map((shift, i) =>
      cards[i].animate([{ transform: "none" }, { transform: `translateY(${shift}px)` }], {
        duration: duration("medium"),
        easing: easing("move"),
        fill: "forwards",
      }),
    );
    void Promise.all(animations.map((a) => a.finished)).then(finish, finish);
  }

  if (items.length === 0) return null;
  if (items.length === 1) return <div data-dose-stack="">{items[0].card}</div>;

  if (open) {
    return (
      <div data-dose-stack="" className="flex flex-col gap-2">
        <ul ref={listRef} aria-label="Отмеченные приёмы" className="flex flex-col gap-2">
          {items.map((item, i) => (
            // Earlier cards above later ones while they slide (the top card stays on top, as in the stack).
            <li key={item.id} className="relative" style={{ zIndex: items.length - i }}>
              {item.card}
            </li>
          ))}
        </ul>
        <Button asChild variant="tertiary">
          <Link href={closeHref} replace scroll={false} onClick={collapse}>
            Свернуть
          </Link>
        </Button>
      </div>
    );
  }

  const layers = Math.min(items.length - 1, LAYER_SHIFT.length);
  return (
    <Link
      data-dose-stack=""
      href={openHref}
      replace
      scroll={false}
      onClick={expand}
      className={`relative block rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${STACK_PADDING[layers]}`}
    >
      <div className="relative">
        {/* Layers have the size of the top card and are drawn under it, deepest first. */}
        {Array.from({ length: layers }, (_, k) => layers - 1 - k).map((i) => (
          <span
            key={i}
            aria-hidden="true"
            className={`absolute inset-0 rounded-card border border-info bg-info-soft shadow-card ${LAYER_SHIFT[i]}`}
          />
        ))}
        <div className="relative">{items[0].card}</div>
      </div>
      <span className="sr-only">— показать все отмеченные приёмы ({items.length})</span>
    </Link>
  );
}
