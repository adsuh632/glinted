"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActive, NAV } from "./Sidebar";

const SHORT: Record<string, string> = {
  "/": "Home",
  "/conversations": "Talks",
  "/ask": "Ask",
  "/insights": "Insights",
  "/profile": "Profile",
  "/settings": "Settings",
};

/** Below 768px the sidebar becomes this bottom tab bar. */
export function MobileTabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="glass fixed inset-x-0 bottom-0 z-30 border-t border-white/80 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="mx-auto grid max-w-[560px] grid-cols-6">
        {NAV.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 px-1 pb-2 pt-2.5 text-[10.5px] transition-colors duration-150 ${
                  active ? "font-medium text-ink" : "text-muted"
                }`}
              >
                <span className={`grid h-7 w-11 place-items-center rounded-full ${active ? "bg-white shadow-[var(--shadow-card)]" : ""}`}>
                  <Icon width={19} height={19} />
                </span>
                <span className="max-w-full truncate">{SHORT[href]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
