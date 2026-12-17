"use client";

import { useState, useTransition } from "react";
import { markDose } from "@/app/today/actions";
import { DoseCard } from "@/components/dose-card";
import { currentDoseId, type DoseMark, type TodayDose } from "@/lib/today/doses";
import { MARK_ERROR_MESSAGES } from "@/lib/today/mark-errors";

export function TodayDoses({ doses }: { doses: TodayDose[] }) {
  // Marks made or discovered in this window, by medication id. A mark is never replaced.
  const [localMarks, setLocalMarks] = useState<Record<string, DoseMark>>({});
  // Marked by someone else, but the mark could not be read back.
  const [alreadyTaken, setAlreadyTaken] = useState<Record<string, true>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const merged = doses.map((d) => ({ ...d, mark: localMarks[d.id] ?? d.mark }));
  const currentId = currentDoseId(merged.map((d) => ({ ...d, taken: Boolean(d.mark || alreadyTaken[d.id]) })));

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

  function give(id: string) {
    if (pendingId) return; // server actions run one at a time
    setPendingId(id);
    startTransition(async () => {
      try {
        const result = await markDose(id);
        if (result.status === "marked") {
          keepMark(id, result.mark);
          setError(id, null);
        } else if (result.status === "already") {
          if (result.mark) keepMark(id, result.mark);
          else setAlreadyTaken((prev) => ({ ...prev, [id]: true }));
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

  return (
    <ul className="flex flex-col gap-2">
      {merged.map((d) => (
        <li key={d.id}>
          <DoseCard
            medication={d.name}
            dose={d.dose}
            time={d.time}
            mark={d.mark}
            alreadyTaken={Boolean(alreadyTaken[d.id])}
            current={d.id === currentId}
            pending={pendingId === d.id}
            error={errors[d.id]}
            onGive={() => give(d.id)}
          />
        </li>
      ))}
    </ul>
  );
}
