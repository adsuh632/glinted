"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { APP_NAME } from "@/lib/brand";
import { ChartIcon, ChatIcon, HomeIcon, LockIcon, ProfileIcon, SettingsIcon } from "./icons";

export const NAV = [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/conversations", label: "Conversations", Icon: ChatIcon },
  { href: "/insights", label: "Insights", Icon: ChartIcon },
  { href: "/profile", label: "Speaking profile", Icon: ProfileIcon },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
];

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 flex h-dvh w-60 shrink-0 flex-col bg-sidebar px-4 py-6">
      <Link href="/" className="px-3 text-[17px] font-semibold tracking-tight">
        {APP_NAME}
      </Link>
      <nav aria-label="Main" className="mt-8 flex flex-col gap-1">
        {NAV.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-[10px] px-3 py-2 text-[14px] transition-colors duration-150 ${
                active
                  ? "bg-black/[0.06] font-medium text-ink"
                  : "text-muted hover:bg-black/[0.03] hover:text-ink"
              }`}
            >
              <Icon className={active ? "text-ink" : "text-muted"} />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto rounded-card border border-border bg-card p-4">
        <p className="flex items-center gap-2 text-[13px] font-medium">
          <LockIcon width={15} height={15} /> Saved on this device only
        </p>
        <p className="mt-1.5 text-[12.5px] leading-snug text-muted">
          Transcripts go to the AI for analysis and aren&apos;t stored there.
        </p>
      </div>
    </aside>
  );
}
