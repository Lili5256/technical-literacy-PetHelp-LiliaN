import Link from "next/link";
import { BackIcon } from "@/components/icons";

// Round «back» button of the Figma frame «Сегодня» (white 44px circle with «‹»). A link, not a div with onClick.
export function BackButton({ href, label = "Назад" }: { href: string; label?: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-surface text-ink hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <BackIcon />
    </Link>
  );
}
