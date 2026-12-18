"use client";

import { useActionState, useEffect, useState, type FormEvent } from "react";
import { BottomSheet, useCloseSheet } from "@/components/bottom-sheet";
import { ErrorMessage } from "@/components/error-message";
import { FormField, fieldControlProps } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import type { AccountState } from "@/app/profile/actions";
import { ACCOUNT_SHEET } from "@/lib/profile/sheets";
import {
  hasAccountErrors,
  validateAccount,
  type AccountField,
  type AccountFieldErrors,
  type AccountInput,
} from "@/lib/profile/validate";

type SaveAction = (state: AccountState, formData: FormData) => Promise<AccountState>;

const FIELDS: { name: AccountField; label: string; type: string; autoComplete: string; inputMode?: "tel" | "email" }[] = [
  { name: "displayName", label: "Имя", type: "text", autoComplete: "name" },
  { name: "phone", label: "Номер телефона", type: "tel", autoComplete: "tel", inputMode: "tel" },
  { name: "reportEmail", label: "Почта для отчётов", type: "email", autoComplete: "email", inputMode: "email" },
];

function AccountForm({ values, action }: { values: AccountInput; action: SaveAction }) {
  const close = useCloseSheet();
  const [state, formAction, pending] = useActionState(action, { values, fieldErrors: {}, formError: null, saved: false });
  const [clientErrors, setClientErrors] = useState<AccountFieldErrors | null>(null);
  const errors = clientErrors ?? state.fieldErrors;

  useEffect(() => {
    if (state.saved) close();
  }, [state, close]);

  function check(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const text = (key: AccountField) => String(data.get(key) ?? "");
    const found = validateAccount({ displayName: text("displayName"), phone: text("phone"), reportEmail: text("reportEmail") });
    if (hasAccountErrors(found)) {
      event.preventDefault();
      setClientErrors(found);
      const first = FIELDS.find((f) => found[f.name]);
      if (first) event.currentTarget.querySelector<HTMLInputElement>(`#account-${first.name}`)?.focus();
      return;
    }
    setClientErrors(null);
  }

  return (
    <form action={formAction} onSubmit={check} noValidate className="flex flex-col gap-4 text-ink">
      {state.formError && !clientErrors && <ErrorMessage title={state.formError} />}
      {FIELDS.map((field) => {
        const id = `account-${field.name}`;
        return (
          <FormField key={field.name} id={id} label={field.label} error={errors[field.name]}>
            <input
              {...fieldControlProps(id, errors[field.name])}
              name={field.name}
              type={field.type}
              autoComplete={field.autoComplete}
              inputMode={field.inputMode}
              defaultValue={state.values[field.name]}
            />
          </FormField>
        );
      })}
      <Button type="submit" disabled={pending}>
        {pending ? "Сохраняем…" : "Сохранить"}
      </Button>
    </form>
  );
}

// Sheet «Личные данные» (?sheet=account): name, phone and report email of the frame «Профиль» (71:373).
// Saved — the sheet closes like «Закрыть», the cards show the new values (revalidatePath).
export function AccountSheet({
  open,
  closeHref,
  values,
  action,
}: {
  open: boolean;
  closeHref: string;
  values: AccountInput;
  action: SaveAction;
}) {
  return (
    <BottomSheet name={ACCOUNT_SHEET} open={open} closeHref={closeHref} title="Личные данные">
      {/* A new form on every opening: no stale errors or a «saved» state from the last time. */}
      {open && <AccountForm values={values} action={action} />}
    </BottomSheet>
  );
}
