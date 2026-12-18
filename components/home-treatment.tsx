"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import { markDose } from "@/app/today/actions";
import { optimisticMark } from "@/components/today-doses";
import { ArrowIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { dayMonth } from "@/lib/home/calendar";
import { nextDose, type HomeTreatment } from "@/lib/home/home";
import type { DoseMark, MarkStatus } from "@/lib/today/doses";
import { MARK_ERROR_MESSAGES } from "@/lib/today/mark-errors";
import { cn } from "@/lib/utils";

const circle =
  "flex size-11 shrink-0 items-center justify-center rounded-pill bg-surface text-ink hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** White 44px circle with the arrow (top right of the cards). Without href — the picture only (018a: no action yet). */
export function ArrowCircle({ href, label }: { href?: string; label: string }) {
  if (!href) {
    return (
      <span aria-hidden="true" className={circle}>
        <ArrowIcon />
      </span>
    );
  }
  return (
    <Link href={href} aria-label={label} className={circle}>
      <ArrowIcon />
    </Link>
  );
}

/**
 * Card of the «Лечение» block (frames 8:403, 11:111): Label S name and the arrow, Title text,
 * a line and a Mono footnote; «Здоровье» — info colors, «Приём лекарств» — accent colors.
 */
export function TreatmentCard({
  tone,
  name,
  arrow,
  title,
  note,
  children,
}: {
  tone: "info" | "accent";
  name: string;
  arrow: ReactNode;
  title: ReactNode;
  note?: string;
  children?: ReactNode;
}) {
  const info = tone === "info";
  return (
    <article className={cn("flex flex-col gap-2 rounded-card px-4 pt-2 pb-6 text-ink", info ? "bg-info" : "bg-accent")}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="pt-2 font-display text-label-s">{name}</h3>
        {arrow}
      </div>
      <p className="break-words text-title font-bold">{title}</p>
      {note && (
        <>
          <div aria-hidden="true" className={info ? "h-px bg-info-ink" : "h-px bg-accent-ink"} />
          <p className={cn("break-words font-mono text-mono", info ? "text-info-ink" : "text-accent-ink")}>{note}</p>
        </>
      )}
      {children}
    </article>
  );
}

/** «Здоровье»: the survey (sheet in 018b; the arrow has no action yet). */
export function HealthCard() {
  return (
    <TreatmentCard
      tone="info"
      name="Здоровье"
      arrow={<ArrowCircle label="Пройти опрос" />}
      title={
        <>
          Пройдите опрос
          <br />о состоянии питомца
        </>
      }
      note="Опишите состояние питомца в коротком опросе"
    />
  );
}

export interface MedsCardProps {
  treatment: HomeTreatment;
  /** «Today» of the pet (the arrow). */
  todayHref: string;
  /** «Новый курс» for the owner; null — a helper (no button). */
  newCourseHref: string | null;
}

/**
 * «Приём лекарств»: the next dose of today with «Принято» / «Пропущено» (the same server action as on «Today»).
 * The mark shows at once (useOptimistic): the card moves to the following dose; on an error the dose comes back
 * with the error text.
 */
export function MedsCard({ treatment, todayHref, newCourseHref }: MedsCardProps) {
  const doses = treatment.kind === "active" ? treatment.doses : [];
  const [localMarks, setLocalMarks] = useState<Record<string, DoseMark>>({});
  const [optimisticMarks, addOptimisticMark] = useOptimistic(
    localMarks,
    (state, { id, mark }: { id: string; mark: DoseMark }) => ({ ...state, [id]: mark }),
  );
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const arrow = <ArrowCircle href={todayHref} label="Открыть приёмы на сегодня" />;

  if (treatment.kind === "none") {
    return (
      <TreatmentCard tone="accent" name="Приём лекарств" arrow={arrow} title="Курса пока нет">
        {newCourseHref && (
          <div className="flex">
            <Button asChild variant="tertiary">
              <Link href={newCourseHref}>Новый курс</Link>
            </Button>
          </div>
        )}
      </TreatmentCard>
    );
  }
  if (treatment.kind === "upcoming") {
    return (
      <TreatmentCard
        tone="accent"
        name="Приём лекарств"
        arrow={arrow}
        title={`Курс начнётся ${dayMonth(treatment.startDate)}`}
      />
    );
  }

  const merged = doses.map((d) => ({ ...d, mark: d.mark ?? optimisticMarks[d.id] ?? null }));
  const next = nextDose(merged);
  const progress = `Сегодня ${treatment.day} день лечения из ${treatment.total}`;
  // On an error the dose comes back and the text stays under it until another mark.
  const shownError = error && next?.id === error.id ? error.message : null;

  function mark(id: string, status: MarkStatus) {
    if (pending) return;
    setError(null);
    startTransition(async () => {
      addOptimisticMark({ id, mark: optimisticMark(status, new Date()) });
      try {
        const result = await markDose(id, status);
        if (result.status === "marked") setLocalMarks((prev) => ({ ...prev, [id]: result.mark }));
        else if (result.status === "already" && result.mark) {
          const known = result.mark;
          setLocalMarks((prev) => ({ ...prev, [id]: known }));
          setError({ id, message: result.message });
        } else setError({ id, message: result.message });
      } catch {
        setError({ id, message: MARK_ERROR_MESSAGES.failed });
      }
    });
  }

  if (!next) {
    const title = doses.length === 0 ? "На сегодня приёмов нет" : "На сегодня всё отмечено";
    return <TreatmentCard tone="accent" name="Приём лекарств" arrow={arrow} title={title} note={progress} />;
  }

  return (
    <TreatmentCard
      tone="accent"
      name="Приём лекарств"
      arrow={arrow}
      title={
        <>
          Следующий приём
          <br />
          <time>{next.time}</time> {next.title}
        </>
      }
      note={progress}
    >
      {shownError && (
        <p role="alert" className="text-caption font-semibold text-ink">
          {shownError}
        </p>
      )}
      {/* Two buttons 136 wide from the left, as in the frame (135 there). */}
      <div className="flex gap-2 pt-2">
        <Button
          type="button"
          variant="tertiary"
          className="w-34 min-w-0"
          disabled={pending}
          aria-busy={pending || undefined}
          onClick={() => mark(next.id, "taken")}
        >
          <span className="text-caption">Принято</span>
        </Button>
        <Button
          type="button"
          variant="secondary-strong"
          className="w-34 min-w-0"
          disabled={pending}
          aria-busy={pending || undefined}
          onClick={() => mark(next.id, "skipped")}
        >
          <span className="text-caption">Пропущено</span>
        </Button>
      </div>
    </TreatmentCard>
  );
}
