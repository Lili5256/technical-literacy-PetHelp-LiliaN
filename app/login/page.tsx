import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { getCurrentUser } from "@/lib/auth/session";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/courses");

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pt-8 pb-8 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-heading text-surface">PetHelp</h1>
        <p className="text-title font-bold text-surface">Вход</p>
      </header>
      <section aria-label="Вход" className="rounded-card bg-muted p-4 text-ink">
        <LoginForm />
      </section>
    </main>
  );
}
