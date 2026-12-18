"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import { Switch } from "@/components/ui/switch";
import type { NotificationsResult } from "@/app/profile/actions";

// Card «Уведомления» of the frame «Профиль»: the switch moves at once (useOptimistic) and the choice is stored;
// on an error it moves back and the error text is shown under the card text. Nothing is sent (spec 019).
export function NotificationsSwitch({
  enabled,
  action,
}: {
  enabled: boolean;
  action: (enabled: boolean) => Promise<NotificationsResult>;
}) {
  const labelId = useId();
  const descriptionId = useId();
  const [error, setError] = useState<string | null>(null);
  const [optimistic, setOptimistic] = useOptimistic(enabled);
  const [pending, startTransition] = useTransition();

  function change(next: boolean) {
    setError(null);
    startTransition(async () => {
      setOptimistic(next);
      const result = await action(next);
      if (!result.ok) setError(result.message);
    });
  }

  return (
    <section aria-labelledby={labelId} className="flex flex-col rounded-card bg-muted px-4 pb-4 text-ink">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h2 id={labelId} className="text-body">
          Уведомления
        </h2>
        <Switch
          checked={optimistic}
          onCheckedChange={change}
          labelledBy={labelId}
          describedBy={descriptionId}
          disabled={pending}
        />
      </div>
      <p id={descriptionId} className="text-caption">
        Будем сообщать о необходимых приёмах лекарств
      </p>
      {error && (
        <p role="alert" className="pt-2 text-caption font-semibold">
          {error}
        </p>
      )}
    </section>
  );
}
