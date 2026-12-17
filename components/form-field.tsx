import type { ReactNode } from "react";

/** Props that link a control to its error text (aria-invalid + aria-describedby + danger outline). */
export function fieldControlProps(id: string, error?: string) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
    className: "aria-invalid:outline-2 aria-invalid:outline-danger",
  } as const;
}

/** Label + control + error text. Error style follows DESIGN.md («Расхождения», экран «Вход»). */
export function FormField({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-body font-bold">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-caption font-semibold">
          {error}
        </p>
      )}
    </div>
  );
}
