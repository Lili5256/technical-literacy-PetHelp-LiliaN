import Link from "next/link";
import type { ReactNode } from "react";
import { AccountSheet } from "@/components/account-sheet";
import { ErrorMessage } from "@/components/error-message";
import { InfoIcon, MailIcon } from "@/components/icons";
import { NotificationsSwitch } from "@/components/notifications-switch";
import { ProfileInfoSheets } from "@/components/profile-info-sheets";
import { ScreenTransition } from "@/components/screen-transition";
import { SheetLink } from "@/components/sheet-link";
import { TabBar } from "@/components/tab-bar";
import { Button } from "@/components/ui/button";
import type { AccountState, NotificationsResult } from "@/app/profile/actions";
import type { ProfileView } from "@/lib/profile/queries";
import { ACCOUNT_SHEET } from "@/lib/profile/sheets";
import { SUPPORT_HREF } from "@/lib/profile/support";

export interface ProfileSheets {
  /** Open sheet from ?sheet= (lib/sheet.ts). */
  open: string | null;
  /** Addresses of ?sheet=account | about | privacy | delete-account. */
  hrefs: Record<"account" | "about" | "privacy" | "delete-account", string>;
  closeHref: string;
}

export interface ProfileActions {
  signOut: () => Promise<void>;
  saveAccount: (state: AccountState, formData: FormData) => Promise<AccountState>;
  setNotifications: (enabled: boolean) => Promise<NotificationsResult>;
}

export const NOT_SET = "Не указано";

const row = "flex min-h-11 min-w-0 items-center justify-between gap-4 py-2 text-body text-ink";
// Classes are joined, not merged with cn: tailwind-merge drops a text color next to a custom text size (DESIGN.md).
const rowLink = `${row} rounded-control hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary`;
const card = "flex flex-col rounded-card bg-muted px-4 py-2 text-ink";
const divider = <div aria-hidden="true" className="h-px bg-secondary" />;

/** A row of a card: label left, value right (`text-secondary`; empty — «Не указано»). */
function Value({ value, mono = false }: { value: string | null; mono?: boolean }) {
  return (
    <span className={`min-w-0 truncate text-right text-secondary ${mono && value ? "font-mono text-mono" : "text-body"}`}>
      {value ?? NOT_SET}
    </span>
  );
}

function AccountRow({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <SheetLink href={href} name={ACCOUNT_SHEET} className={rowLink}>
      <span className="shrink-0">{label}</span>
      {children}
    </SheetLink>
  );
}

// Screen «Профиль» of the Figma frame 71:373 («Профиль владельца питомца»). Header without «‹» and «✕»:
// «Профиль» is a tab (map 011). Name, phone and report email open the sheet «Личные данные»; the switch
// only stores the choice; «Удалить аккаунт» explains it is not available yet (spec 019).
export function ProfileScreen({
  view,
  sheets,
  actions,
}: {
  /** null — the profile could not be read. */
  view: ProfileView | null;
  sheets: ProfileSheets;
  actions: ProfileActions;
}) {
  return (
    <>
      <ScreenTransition>
        <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-8 sm:px-6">
          <h1 className="pb-4 text-center text-title font-bold text-surface">Профиль</h1>

          {view ? (
            <>
              <section aria-label="Личные данные" className={card}>
                <AccountRow href={sheets.hrefs.account} label="Имя">
                  <Value value={view.displayName} />
                </AccountRow>
                {divider}
                <AccountRow href={sheets.hrefs.account} label="Номер телефона">
                  <Value value={view.phone} mono />
                </AccountRow>
              </section>

              <NotificationsSwitch enabled={view.notificationsEnabled} action={actions.setNotifications} />

              <section aria-label="Отчёты" className={card}>
                <AccountRow href={sheets.hrefs.account} label="Почта для отчётов">
                  <Value value={view.reportEmail} mono />
                </AccountRow>
              </section>
            </>
          ) : (
            <ErrorMessage
              title="Не удалось загрузить профиль"
              description="Проверьте соединение и попробуйте ещё раз."
              action={
                <Button asChild>
                  <Link href="/profile">Повторить</Link>
                </Button>
              }
            />
          )}

          <div className="flex flex-col gap-2">
            <section aria-label="О приложении и поддержка" className={card}>
              <SheetLink href={sheets.hrefs.about} name="about" className={rowLink}>
                <span>О приложении</span>
                <InfoIcon className="shrink-0 text-secondary" />
              </SheetLink>
              {divider}
              <a href={SUPPORT_HREF} className={rowLink}>
                <span>Написать в поддержку</span>
                <MailIcon className="shrink-0 text-secondary" />
              </a>
            </section>
            <SheetLink
              href={sheets.hrefs.privacy}
              name="privacy"
              className="flex min-h-11 items-center self-start px-4 text-caption text-accent hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary"
            >
              Политика конфиденциальности
            </SheetLink>
          </div>

          <div className="flex flex-col gap-2 pt-8">
            <form action={actions.signOut} className="flex flex-col">
              <Button type="submit" variant="secondary">
                Выйти
              </Button>
            </form>
            <SheetLink
              href={sheets.hrefs["delete-account"]}
              name="delete-account"
              className="flex min-h-11 items-center justify-center rounded-button text-body text-surface hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary"
            >
              Удалить аккаунт
            </SheetLink>
          </div>
          {/* Keeps the last block clear of the fixed tab bar. */}
          <div aria-hidden="true" className="h-32 shrink-0" />
        </main>
      </ScreenTransition>
      <TabBar active="profile" />

      {view && (
        <AccountSheet
          open={sheets.open === ACCOUNT_SHEET}
          closeHref={sheets.closeHref}
          values={{ displayName: view.displayName ?? "", phone: view.phone ?? "", reportEmail: view.reportEmail ?? "" }}
          action={actions.saveAccount}
        />
      )}
      <ProfileInfoSheets open={sheets.open} closeHref={sheets.closeHref} />
    </>
  );
}
