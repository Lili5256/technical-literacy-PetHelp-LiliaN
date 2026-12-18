import Link from "next/link";
import type { ReactNode } from "react";
import { ScreenTransition } from "@/components/screen-transition";
import { TabBar } from "@/components/tab-bar";

// Layout of the course screens (/courses/new, /courses/[id], edit): back link to the home screen, optional title, tab bar.
export function CourseScreenShell({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <>
      <ScreenTransition>
        <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pt-8 sm:px-6">
          <Link
            href="/"
            className="flex min-h-11 items-center self-start text-body text-surface underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            ← Главная
          </Link>
          {title && <h1 className="text-title font-bold text-surface">{title}</h1>}
          {children}
          {/* Keeps the last block clear of the fixed tab bar. */}
          <div aria-hidden="true" className="h-32 shrink-0" />
        </main>
      </ScreenTransition>
      <TabBar active="home" />
    </>
  );
}
