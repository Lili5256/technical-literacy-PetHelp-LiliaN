import { cn } from "@/lib/utils";

type TabId = "courses" | "today";

const TABS: { id: TabId; href: string; label: string; icon: React.ReactNode }[] = [
  {
    id: "courses",
    href: "/courses",
    label: "Мои курсы",
    icon: (
      <path d="M8 6h11M8 12h11M8 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    ),
  },
  {
    id: "today",
    href: "/today",
    label: "Сегодня",
    icon: (
      <path d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
];

// Tab Bar from the Figma UI-kit. Active tab: filled circle + semibold label + aria-current (not color only).
export function TabBar({ active }: { active: TabId }) {
  return (
    <nav
      aria-label="Основная навигация"
      className="fixed bottom-safe left-1/2 z-10 flex -translate-x-1/2 gap-2 rounded-pill bg-surface p-2 text-ink shadow-card"
    >
      {TABS.map((tab) => {
        const isActive = tab.id === active;
        return (
          <a
            key={tab.id}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className="flex min-h-11 min-w-24 flex-col items-center justify-center rounded-pill px-4 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className={cn("flex size-10 items-center justify-center rounded-pill", isActive && "bg-primary")}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-6">
                {tab.icon}
              </svg>
            </span>
            <span className={cn("whitespace-nowrap text-caption", isActive ? "font-semibold" : "text-secondary")}>{tab.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
