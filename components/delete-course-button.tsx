"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/error-message";
import type { DeleteState } from "@/app/courses/actions";

// "Удалить" with an inline confirmation (no window.confirm): warns that dose marks are deleted too.
export function DeleteCourseButton({
  courseTitle,
  action,
}: {
  courseTitle: string;
  action: (state: DeleteState) => Promise<DeleteState>;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(action, { error: null });

  if (!open) {
    return (
      <Button type="button" variant="destructive" onClick={() => setOpen(true)}>
        Удалить
      </Button>
    );
  }

  return (
    <section
      aria-labelledby="delete-title"
      className="flex flex-col gap-4 rounded-card border-2 border-danger bg-surface p-4 text-ink"
    >
      <h2 id="delete-title" className="text-body font-bold">
        Удалить курс «{courseTitle}»?
      </h2>
      <p className="text-body">Препараты и все отметки приёма этого курса тоже удалятся. Отменить это нельзя.</p>
      {state.error && <ErrorMessage title={state.error} />}
      <form action={formAction} className="flex flex-col gap-4 sm:flex-row">
        <Button type="submit" variant="destructive" disabled={pending} className="sm:flex-1">
          {pending ? "Удаляем…" : "Удалить курс"}
        </Button>
        <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)} className="sm:flex-1">
          Отмена
        </Button>
      </form>
    </section>
  );
}
