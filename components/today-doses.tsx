"use client";

import { useState } from "react";
import { DoseCard } from "@/components/dose-card";
import { formatTime, type Dose } from "@/lib/mock-today";

export function TodayDoses({ doses }: { doses: Dose[] }) {
  // dose id -> "HH:MM" when it was given. Kept in memory only (spec 001: no persistence).
  const [givenAt, setGivenAt] = useState<Record<string, string>>({});

  function markGiven(id: string) {
    const time = formatTime(new Date());
    // Never overwrite an existing mark.
    setGivenAt((prev) => (id in prev ? prev : { ...prev, [id]: time }));
  }

  const currentId = doses.find((d) => !(d.id in givenAt))?.id;

  return (
    <ul className="flex flex-col gap-2">
      {doses.map((d) => (
        <li key={d.id}>
          <DoseCard
            medication={d.medication}
            dose={d.dose}
            time={d.time}
            givenAt={givenAt[d.id]}
            current={d.id === currentId}
            onGive={() => markGiven(d.id)}
          />
        </li>
      ))}
    </ul>
  );
}
