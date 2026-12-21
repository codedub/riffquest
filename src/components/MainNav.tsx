"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncStatus } from "@/lib/sync/client";
import { Logo } from "./Logo";
import { SyncBadge } from "./SyncBadge";
import { Icon, type IconName } from "./ui";

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/learn", label: "Learn", icon: "map" },
  { href: "/riffs", label: "Riffs", icon: "note" },
  { href: "/arcade", label: "Arcade", icon: "game" },
  { href: "/more", label: "More", icon: "grid" },
];

/**
 * The five main places in the app. A bar across the top on tablets and
 * laptops; tabs along the bottom on phones. Only shown on those five screens,
 * so lessons, riffs and games keep the whole screen.
 */
export function MainNav() {
  const path = usePathname();
  const sync = useSyncStatus();
  if (!TABS.some((t) => t.href === path)) return null;
  return (
    <>
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 pt-4 sm:px-8">
        <Link href="/" aria-label="RiffQuest home" className="focus-ring rounded-xl">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-1 rounded-2xl border border-white/[0.07] bg-amp-800/70 p-1 md:flex" aria-label="Main">
          {TABS.map((t) => {
            const on = t.href === path;
            return (
              <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={`focus-ring flex h-11 items-center gap-2 rounded-xl px-4 font-semibold ${on ? "bg-volt text-white" : "text-steel hover:bg-white/5 hover:text-bone"}`}>
                <Icon name={t.icon} size={18} /> {t.label}
              </Link>
            );
          })}
        </nav>
        <SyncBadge status={sync.status} compact />
      </header>
      <nav data-tabbar className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-white/10 bg-stage-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden" aria-label="Main">
        {TABS.map((t) => {
          const on = t.href === path;
          return (
            <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={`focus-ring flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${on ? "text-volt-light" : "text-steel"}`}>
              <Icon name={t.icon} size={22} />
              {t.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
