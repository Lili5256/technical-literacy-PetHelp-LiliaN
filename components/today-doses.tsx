"use client";

import { useState, useTransition } from "react";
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

  const merged = doses.map((d) => ({ ...d, mark: d.mark ?? localMarks[d.id] ?? null }));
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
    startTransition(async () => {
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
  );

  const current = rest.find((c) => c.state === "current");
  const others = rest.filter((c) => c !== current);
  // Groups as in the frame: stack, Current, the other doses — 16 apart; cards inside a group — 8 apart.
  return (
    <div className="flex flex-col gap-4">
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
