"use client";

import Link from "next/link";
import { useActionState, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/error-message";
import { FormField, fieldControlProps } from "@/components/form-field";
import { PET_SPECIES, SPECIES_LABELS, type CourseFieldErrors, type CourseFormState, type CourseInput } from "@/lib/courses/types";
import { hasCourseErrors, medicationField, validateCourse } from "@/lib/courses/validate-course";

type Action = (state: CourseFormState, formData: FormData) => Promise<CourseFormState>;

type CourseFields = Omit<CourseInput, "medications">;

function courseFields({ petName, petSpecies, title, startDate, endDate }: CourseInput): CourseFields {
  return { petName, petSpecies, title, startDate, endDate };
}

interface Row {
  key: number;
  id?: string;
  name: string;
  dose: string;
  doseTime: string;
}

// Course create/edit form: pet, course dates and a list of medications (at least one).
// Checks the same rules as the Server Action before submitting; server errors are shown in Russian.
export function CourseForm({
  action,
  initialValues,
  submitLabel,
  cancelHref,
}: {
  action: Action;
  initialValues: CourseInput;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, {
    values: initialValues,
    fieldErrors: {},
    formError: null,
  });

  const nextKey = useRef(0);
  const toRows = (values: CourseInput): Row[] =>
    values.medications.map((m) => ({ key: nextKey.current++, ...m }));

  const [course, setCourse] = useState<CourseFields>(() => courseFields(initialValues));
  const [rows, setRows] = useState<Row[]>(() => toRows(initialValues));
  const [clientErrors, setClientErrors] = useState<CourseFieldErrors | null>(null);

  // After a server reply, show the values the server saw (they are already trimmed).
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    setCourse(courseFields(state.values));
    setRows(toRows(state.values));
    setClientErrors(null);
  }

  const errors = clientErrors ?? state.fieldErrors;
  const formError = clientErrors ? null : state.formError;

  const current = (): CourseInput => ({
    ...course,
    medications: rows.map(({ id, name, dose, doseTime }) => ({ ...(id ? { id } : {}), name, dose, doseTime })),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const found = validateCourse(current());
    if (hasCourseErrors(found)) {
      event.preventDefault();
      setClientErrors(found);
      return;
    }
    setClientErrors(null);
  }

  const set = (field: keyof CourseFields) => (event: { target: { value: string } }) =>
    setCourse((c) => ({ ...c, [field]: event.target.value }));

  const setRow = (key: number, field: "name" | "dose" | "doseTime", value: string) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));

  return (
    <form action={formAction} onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
      {formError && <ErrorMessage title={formError} />}

      <section aria-labelledby="pet-title" className="flex flex-col gap-4 rounded-card bg-muted p-4 text-ink">
        <h2 id="pet-title" className="text-caption font-semibold">
          Питомец
        </h2>
        <FormField id="petName" label="Кличка" error={errors.petName}>
          <input
            {...fieldControlProps("petName", errors.petName)}
            name="petName"
            autoComplete="off"
            value={course.petName}
            onChange={set("petName")}
          />
        </FormField>
        <FormField id="petSpecies" label="Вид" error={errors.petSpecies}>
          <select
            {...fieldControlProps("petSpecies", errors.petSpecies)}
            name="petSpecies"
            value={course.petSpecies}
            onChange={set("petSpecies")}
          >
            <option value="" disabled>
              Выберите вид
            </option>
            {PET_SPECIES.map((s) => (
              <option key={s} value={s}>
                {SPECIES_LABELS[s]}
              </option>
            ))}
          </select>
        </FormField>
      </section>

      <section aria-labelledby="course-title" className="flex flex-col gap-4 rounded-card bg-muted p-4 text-ink">
        <h2 id="course-title" className="text-caption font-semibold">
          Курс
        </h2>
        <FormField id="title" label="Название курса" error={errors.title}>
          <input
            {...fieldControlProps("title", errors.title)}
            name="title"
            autoComplete="off"
            value={course.title}
            onChange={set("title")}
          />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="startDate" label="Дата начала" error={errors.startDate}>
            <input
              {...fieldControlProps("startDate", errors.startDate)}
              name="startDate"
              type="date"
              value={course.startDate}
              onChange={set("startDate")}
            />
          </FormField>
          <FormField id="endDate" label="Дата окончания" error={errors.endDate}>
            <input
              {...fieldControlProps("endDate", errors.endDate)}
              name="endDate"
              type="date"
              min={course.startDate || undefined}
              value={course.endDate}
              onChange={set("endDate")}
            />
          </FormField>
        </div>
      </section>

      <section aria-labelledby="meds-title" className="flex flex-col gap-4 rounded-card bg-muted p-4 text-ink">
        <h2 id="meds-title" className="text-caption font-semibold">
          Препараты
        </h2>
        {errors.medications && (
          <p role="alert" className="text-body font-bold">
            {errors.medications}
          </p>
        )}
        <ol className="flex flex-col gap-4">
          {rows.map((row, index) => {
            const nameId = medicationField(index, "name");
            const doseId = medicationField(index, "dose");
            const timeId = medicationField(index, "doseTime");
            return (
              <li key={row.key}>
                <fieldset className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4">
                  <legend className="sr-only">Препарат {index + 1}</legend>
                  {row.id && <input type="hidden" name={`medications.${index}.id`} value={row.id} />}
                  <FormField id={nameId} label={`Препарат ${index + 1}`} error={errors[nameId]}>
                    <input
                      {...fieldControlProps(nameId, errors[nameId])}
                      name={nameId}
                      autoComplete="off"
                      value={row.name}
                      onChange={(e) => setRow(row.key, "name", e.target.value)}
                    />
                  </FormField>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField id={doseId} label="Доза" error={errors[doseId]}>
                      <input
                        {...fieldControlProps(doseId, errors[doseId])}
                        name={doseId}
                        autoComplete="off"
                        value={row.dose}
                        onChange={(e) => setRow(row.key, "dose", e.target.value)}
                      />
                    </FormField>
                    <FormField id={timeId} label="Время приёма" error={errors[timeId]}>
                      <input
                        {...fieldControlProps(timeId, errors[timeId])}
                        name={timeId}
                        type="time"
                        value={row.doseTime}
                        onChange={(e) => setRow(row.key, "doseTime", e.target.value)}
                      />
                    </FormField>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={rows.length === 1}
                    aria-label={`Удалить препарат ${index + 1}`}
                    onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))}
                  >
                    Удалить препарат
                  </Button>
                </fieldset>
              </li>
            );
          })}
        </ol>
        <Button
          type="button"
          variant="tertiary"
          onClick={() => setRows((rs) => [...rs, { key: nextKey.current++, name: "", dose: "", doseTime: "" }])}
        >
          Добавить препарат
        </Button>
      </section>

      <div className="flex flex-col gap-4 sm:flex-row-reverse">
        <Button type="submit" disabled={pending} className="sm:flex-1">
          {pending ? "Сохраняем…" : submitLabel}
        </Button>
        <Button asChild variant="tertiary" className="sm:flex-1">
          <Link href={cancelHref}>Отмена</Link>
        </Button>
      </div>
    </form>
  );
}
