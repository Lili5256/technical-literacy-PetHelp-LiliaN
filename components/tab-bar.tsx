import Link from "next/link";
import type { ComponentType } from "react";
import { CalendarIcon, HomeIcon, ProfileIcon, type IconProps } from "@/components/icons";
import { TAB_TRANSITION } from "@/components/screen-transition";
import { ViewTransition } from "@/components/view-transition";

export type TabId = "home" | "today" | "profile";

export const TABS: { id: TabId; href: string; label: string; Icon: ComponentType<IconProps> }[] = [
  { id: "home", href: "/", label: "Главная", Icon: HomeIcon },
  { id: "today", href: "/today", label: "Сегодня", Icon: CalendarIcon },
  { id: "profile", href: "/profile", label: "Профиль", Icon: ProfileIcon },
];

// Tab Bar of the Figma UI-kit (34:128). Active tab: filled circle + semibold label + aria-current (not color only).
export function TabBar({ active }: { active: TabId }) {
  return (
    <nav
      aria-label="Основная навигация"
      // Named for View Transitions: the bar stays put while the screens change (globals.css).
      style={{ viewTransitionName: "tab-bar" }}
      className="fixed bottom-safe left-1/2 z-10 flex -translate-x-1/2 rounded-pill bg-surface py-2 text-ink shadow-card"
    >
      {TABS.map(({ id, href, label, Icon }) => {
        const isActive = id === active;
        return (
          <Link
            key={id}
            href={href}
            transitionTypes={[TAB_TRANSITION]}
            aria-current={isActive ? "page" : undefined}
            className="flex min-h-11 w-22 flex-col items-center justify-center rounded-pill focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="relative flex size-10 items-center justify-center">
              {/* One circle shared by all pages (name tab-indicator): it slides to the new tab. */}
              {isActive && (
                <ViewTransition name="tab-indicator" share="auto" default="none">
                  <span aria-hidden="true" className="absolute inset-0 rounded-pill bg-primary" />
                </ViewTransition>
              )}
              <Icon className="relative" />
            </span>
            {/* Plain strings, not cn(): tailwind-merge would drop text-caption next to a text color (DESIGN.md). */}
            <span className={isActive ? "whitespace-nowrap text-caption font-semibold" : "whitespace-nowrap text-caption text-secondary"}>
              {label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
