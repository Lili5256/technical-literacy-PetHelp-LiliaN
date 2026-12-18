"use client";

import { useLayoutEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { markDose } from "@/app/today/actions";
import { DoseCard } from "@/components/dose-card";
import { DoseStack } from "@/components/dose-stack";
import type { DayKind } from "@/lib/today/day";
import {
  cardState,
  currentDoseId,
  markLabel,
  splitStack,
  type DoseCardState,
  type DoseMark,
  type MarkStatus,
  type TodayDose,
} from "@/lib/today/doses";
import { MARK_ERROR_MESSAGES } from "@/lib/today/mark-errors";
import { moscowNow } from "@/lib/courses/schedule";
import { duration, easing, reducedMotion } from "@/lib/motion";

/** The mark shown at once after «Принято» / «Пропущено», before the server answers (spec 017). */
export function optimisticMark(status: MarkStatus, now: Date): DoseMark {
  return { status, time: moscowNow(now).time, author: "вы", already: false };
}

/**
 * A copy of the pressed card flies from its place to the stack and fades (the real card is already in the
 * stack, hidden under the top one when the stack is collapsed). Visual only: aria-hidden, no pointer events.
 */
function prepareFlight(card: HTMLElement): (stack: HTMLElement | null) => void {
  const from = card.getBoundingClientRect();
  const ghost = card.cloneNode(true) as HTMLElement;
  ghost.setAttribute("aria-hidden", "true");
  ghost.removeAttribute("data-dose-id");
  Object.assign(ghost.style, {
    position: "fixed",
    left: `${from.left}px`,
    top: `${from.top}px`,
    width: `${from.width}px`,
    margin: "0",
    pointerEvents: "none",
    zIndex: "5",
  });
  document.body.append(ghost);
  return (stack) => {
    const to = stack?.getBoundingClientRect() ?? from;
    const animation = ghost.animate(
      [
        { translate: "0 0", scale: "1", opacity: 1 },
        { translate: `${to.left - from.left}px ${to.top - from.top}px`, scale: "0.96", opacity: 0 },
      ],
      { duration: duration("medium"), easing: easing("move"), fill: "forwards" },
    );
    const remove = () => ghost.remove();
    animation.finished.then(remove, remove);
  };
}

interface Card extends TodayDose {
  state: DoseCardState;
  /** Marked by someone else, but the mark could not be read back. */
  unknownMark: boolean;
}

// Doses of the shown day: stack of marked doses → Current (today only) → Upcoming / missed.
export function TodayDoses({
  doses,
  kind,
  stackOpen,
  openStackHref,
  closeStackHref,
}: {
  doses: TodayDose[];
  kind: DayKind;
  stackOpen: boolean;
  openStackHref: string;
  closeStackHref: string;
}) {
  // Marks made or discovered in this window, by medication id. A mark is never replaced.
  const [localMarks, setLocalMarks] = useState<Record<string, DoseMark>>({});
  const [unknownMarks, setUnknownMarks] = useState<Record<string, true>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  // Shown at once while the action runs; dropped when it ends (kept marks come from localMarks or the server).
  const [optimisticMarks, addOptimisticMark] = useOptimistic(
    localMarks,
    (marks: Record<string, DoseMark>, next: { id: string; mark: DoseMark }) => ({ ...marks, [next.id]: next.mark }),
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const flightRef = useRef<{ id: string; fly: (stack: HTMLElement | null) => void } | null>(null);

  const merged = doses.map((d) => ({ ...d, mark: d.mark ?? optimisticMarks[d.id] ?? null }));
  const currentId =
    kind === "today"
      ? currentDoseId(merged.map((d) => ({ ...d, taken: Boolean(d.mark || unknownMarks[d.id]) })))
      : undefined;
  const cards: Card[] = merged.map((d) => {
    const unknownMark = !d.mark && Boolean(unknownMarks[d.id]);
    // A mark that could not be read back goes to the stack like a skipped card (no check), «Отмечено».
    const state = unknownMark ? "skipped" : cardState(d, kind, currentId);
    return { ...d, state, unknownMark };
  });
  const { stack, rest } = splitStack(cards);

  // The render where the pressed card is already in the stack: the copy flies to it.
  useLayoutEffect(() => {
    const flight = flightRef.current;
    if (!flight || !stack.some((c) => c.id === flight.id)) return;
    flightRef.current = null;
    flight.fly(rootRef.current?.querySelector<HTMLElement>("[data-dose-stack]") ?? null);
  });

  function keepMark(id: string, mark: DoseMark) {
    setLocalMarks((prev) => (id in prev ? prev : { ...prev, [id]: mark }));
  }

  function setError(id: string, message: string | null) {
    setErrors((prev) => {
      const next = { ...prev };
      if (message) next[id] = message;
      else delete next[id];
      return next;
    });
  }

  function mark(id: string, status: MarkStatus) {
    if (pendingId) return; // server actions run one at a time
    setPendingId(id);
    const card = rootRef.current?.querySelector<HTMLElement>(`[data-dose-id="${id}"]`);
    if (card && !reducedMotion()) flightRef.current = { id, fly: prepareFlight(card) };
    startTransition(async () => {
      addOptimisticMark({ id, mark: optimisticMark(status, new Date()) });
      try {
        const result = await markDose(id, status);
        if (result.status === "marked") {
          keepMark(id, result.mark);
          setError(id, null);
        } else if (result.status === "already") {
          if (result.mark) keepMark(id, result.mark);
          else setUnknownMarks((prev) => ({ ...prev, [id]: true }));
          setError(id, result.message);
        } else {
          setError(id, result.message);
        }
      } catch {
        setError(id, MARK_ERROR_MESSAGES.failed); // network failure before the action answered
      } finally {
        setPendingId(null);
      }
    });
  }

  const render = (c: Card) => (
    <div data-dose-id={c.id}>
      <DoseCard
        title={c.title}
        dose={c.dose}
        time={c.time}
        state={c.state}
        prefix={c.unknownMark ? "Отмечено" : undefined}
        markNote={c.mark ? markLabel(c.mark) : undefined}
        pending={pendingId === c.id}
        error={errors[c.id]}
        onMark={(status) => mark(c.id, status)}
      />
    </div>
  );

  const current = rest.find((c) => c.state === "current");
  const others = rest.filter((c) => c !== current);
  // Groups as in the frame: stack, Current, the other doses — 16 apart; cards inside a group — 8 apart.
  return (
    <div ref={rootRef} className="flex flex-col gap-4">
      <DoseStack
        items={stack.map((c) => ({ id: c.id, card: render(c) }))}
        open={stackOpen}
        openHref={openStackHref}
        closeHref={closeStackHref}
      />
      {current && render(current)}
      {others.length > 0 && (
        <ul className="flex flex-col gap-2">
          {others.map((c) => (
            <li key={c.id}>{render(c)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
