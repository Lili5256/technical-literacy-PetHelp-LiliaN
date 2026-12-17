"use client";

import { useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/error-message";
import { signIn, type LoginState } from "@/app/login/actions";
import { hasErrors, validateLogin, type LoginFieldErrors } from "@/lib/auth/validate-login";

const initialState: LoginState = { email: "", fieldErrors: {}, formError: null };

function Field({
  id,
  label,
  error,
  ...input
}: { id: string; label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-body font-bold">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="aria-invalid:outline-2 aria-invalid:outline-danger"
        {...input}
      />
      {error && (
        <p id={errorId} className="text-caption font-semibold">
          {error}
        </p>
      )}
    </div>
  );
}

// Login form: email + password, client-side check before the Server Action, Russian errors only.
export function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, initialState);
  const [clientErrors, setClientErrors] = useState<LoginFieldErrors | null>(null);
  const errors = clientErrors ?? state.fieldErrors;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const found = validateLogin({ email: String(data.get("email") ?? ""), password: String(data.get("password") ?? "") });
    if (hasErrors(found)) {
      event.preventDefault();
      setClientErrors(found);
      return;
    }
    setClientErrors(null);
  }

  return (
    <form action={formAction} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {state.formError && !clientErrors && <ErrorMessage title={state.formError} />}
      <Field
        id="email"
        name="email"
        type="email"
        label="Почта"
        autoComplete="email"
        inputMode="email"
        defaultValue={state.email}
        error={errors.email}
      />
      <Field
        id="password"
        name="password"
        type="password"
        label="Пароль"
        autoComplete="current-password"
        error={errors.password}
      />
      <Button type="submit" disabled={pending} className="mt-2">
        {pending ? "Входим…" : "Войти"}
      </Button>
    </form>
  );
}
