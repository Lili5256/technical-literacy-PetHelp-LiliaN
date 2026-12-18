import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/ui/button";
import { SUPPORT_EMAIL, SUPPORT_HREF } from "@/lib/profile/support";

/** Sheets of «Профиль» with a short text (spec 019): ?sheet=about | privacy | delete-account. */
export const PROFILE_INFO_SHEETS = ["about", "privacy", "delete-account"] as const;
export type ProfileInfoSheet = (typeof PROFILE_INFO_SHEETS)[number];

export function isProfileInfoSheet(value: string | null): value is ProfileInfoSheet {
  return PROFILE_INFO_SHEETS.some((name) => name === value);
}

const TITLES: Record<ProfileInfoSheet, string> = {
  about: "О приложении",
  privacy: "Политика конфиденциальности",
  "delete-account": "Удалить аккаунт",
};

function Body({ name }: { name: ProfileInfoSheet }) {
  switch (name) {
    case "about":
      return (
        <p className="text-body text-ink">
          PetHelp помогает вести домашнее лечение собаки или кошки: план назначений в одном месте, отметки «Принято» и
          «Пропущено», чтобы не дать лекарство дважды и не пропустить приём. Версия для учебного проекта.
        </p>
      );
    case "privacy":
      return (
        <p className="text-body text-ink">
          Мы храним то, что вы ввели сами: имя, телефон, почту для отчётов, данные питомцев, курсы лечения и отметки
          приёма. Данные видите вы и участники ваших курсов. Мы не передаём их третьим лицам. Чтобы удалить данные,
          напишите в поддержку.
        </p>
      );
    case "delete-account":
      return (
        <div className="flex flex-col gap-4 text-ink">
          <p className="text-body">Пока недоступно, напишите в поддержку: {SUPPORT_EMAIL}.</p>
          <Button asChild>
            <a href={SUPPORT_HREF}>Написать в поддержку</a>
          </Button>
        </div>
      );
  }
}

export function ProfileInfoSheets({ open, closeHref }: { open: string | null; closeHref: string }) {
  return (
    <>
      {PROFILE_INFO_SHEETS.map((name) => (
        <BottomSheet key={name} name={name} open={open === name} closeHref={closeHref} title={TITLES[name]}>
          <Body name={name} />
        </BottomSheet>
      ))}
    </>
  );
}
