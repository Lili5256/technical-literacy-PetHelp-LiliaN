import { Button } from "@/components/ui/button";
import { ScreenTransition } from "@/components/screen-transition";
import { TabBar } from "@/components/tab-bar";

// "Profile" screen (PRODUCT.md). There is no Figma frame: built from tokens (spec 011, section 6; spec 014).
// signOut is the server action passed by the page.
export function ProfileScreen({
  name,
  email,
  signOut,
}: {
  name: string | null;
  email: string | null;
  signOut: () => Promise<void>;
}) {
  return (
    <>
      <ScreenTransition>
        <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pt-8 sm:px-6">
          <h1 className="text-title font-bold text-surface">Профиль</h1>
          <section aria-label="Аккаунт" className="flex flex-col gap-2 rounded-card bg-surface p-4 text-ink">
            <p className={name ? "break-words text-body font-bold" : "text-body text-secondary"}>
              {name ?? "Имя не указано"}
            </p>
            {email && <p className="break-all text-body text-secondary">{email}</p>}
          </section>
          <form action={signOut}>
            <Button type="submit" variant="tertiary">
              Выйти
            </Button>
          </form>
          {/* Keeps the last block clear of the fixed tab bar. */}
          <div aria-hidden="true" className="h-32 shrink-0" />
        </main>
      </ScreenTransition>
      <TabBar active="profile" />
    </>
  );
}
