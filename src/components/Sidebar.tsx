"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { PRIORITY_INFO } from "@/lib/priorities";
import { useDismiss } from "@/lib/use-dismiss";
import { saveSettings, useSettings } from "@/lib/storage";
import { resolveTheme } from "@/lib/theme";
import {
  ChartIcon,
  ChatIcon,
  HomeIcon,
  LockIcon,
  MoonIcon,
  ProfileIcon,
  SettingsIcon,
  SunIcon,
} from "./icons";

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

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** Your initials on a soft tint of the theme's accent. Not the orb: that one means the AI. */
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const ini = initials(name);
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full border border-white/80 font-semibold text-ink"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: "linear-gradient(145deg, var(--color-accent-tint), color-mix(in oklab, var(--color-accent) 22%, var(--color-white)))",
      }}
    >
      {ini || <ProfileIcon width={size * 0.5} height={size * 0.5} />}
    </span>
  );
}

/** In the icon-only rail, a label slides out to the right on hover or keyboard focus. */
function Tip({ children, show }: { children: string; show: boolean }) {
  if (!show) return null;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 translate-x-[-4px] whitespace-nowrap rounded-[8px] bg-ink px-2.5 py-1 text-[12.5px] font-medium text-on-ink opacity-0 shadow-[var(--shadow-card)] transition-[opacity,transform] duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
    >
      {children}
    </span>
  );
}

/** Light / Dark. Follows the device until you pick one, then remembers it. */
function ThemeSwitch({ rail }: { rail: boolean }) {
  const settings = useSettings();
  if (!settings) return <span className="h-9" />;
  const dark = resolveTheme(settings.theme) === "dark";
  if (rail) {
    return (
      <button
        type="button"
        onClick={() => saveSettings({ theme: dark ? "light" : "dark" })}
        aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        className="group relative grid size-10 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-black/[0.05] hover:text-ink"
      >
        {dark ? <SunIcon width={18} height={18} /> : <MoonIcon width={18} height={18} />}
        <Tip show>{dark ? "Light mode" : "Dark mode"}</Tip>
      </button>
    );
  }
  const opt = (value: "light" | "dark", label: string, Icon: typeof SunIcon) => {
    const on = (value === "dark") === dark;
    return (
      <button
        type="button"
        role="radio"
        aria-checked={on}
        onClick={() => saveSettings({ theme: value })}
        className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[12.5px] font-medium transition-colors duration-150 ${
          on ? "bg-card text-ink shadow-[var(--shadow-card)]" : "text-muted hover:text-ink"
        }`}
      >
        <Icon width={14} height={14} />
        {label}
      </button>
    );
  };
  return (
    <div role="radiogroup" aria-label="Appearance" className="flex w-full gap-1 rounded-full bg-black/[0.05] p-1">
      {opt("light", "Light", SunIcon)}
      {opt("dark", "Dark", MoonIcon)}
    </div>
  );
}

const menuItem =
  "flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[14px] text-ink transition-colors duration-150 hover:bg-black/[0.05]";

/** Your profile at the top of the sidebar: who you are, what you're working on, and a menu. */
function ProfileButton({ rail }: { rail: boolean }) {
  const settings = useSettings();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, [wrap]);

  const name = settings?.name.trim() ?? "";
  const top = settings?.priorities[0];
  const sub = top ? PRIORITY_INFO[top].label : "Pick what to work on";
  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={rail ? (name ? `Your profile, ${name}` : "Your profile") : undefined}
        className={`group relative flex w-full items-center gap-2.5 rounded-[14px] text-left transition-colors duration-150 hover:bg-black/[0.04] ${
          rail ? "justify-center p-1" : "p-1.5 pr-2"
        } ${open ? "bg-black/[0.04]" : ""}`}
      >
        <Avatar name={name} size={rail ? 36 : 34} />
        {!rail && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-semibold leading-tight">{name || "Add your name"}</span>
            <span className="block truncate text-[12px] leading-tight text-muted">{sub}</span>
          </span>
        )}
        {!rail && <ChevronIcon />}
        <Tip show={rail && !open}>{name || "Your profile"}</Tip>
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Profile"
          className={`fade-in absolute z-50 w-[240px] rounded-[16px] border border-border bg-card p-1.5 shadow-[var(--shadow-drawer)] ${
            rail ? "left-full top-0 ml-3" : "left-0 top-full mt-1.5"
          }`}
        >
          <Link role="menuitem" href="/profile" onClick={close} className={menuItem}>
            <ProfileIcon width={16} height={16} className="text-muted" /> Profile
          </Link>
          <Link role="menuitem" href="/settings" onClick={close} className={menuItem}>
            <SettingsIcon width={16} height={16} className="text-muted" /> Settings
          </Link>
          <p className="mt-1 flex items-start gap-2 border-t border-border px-2.5 pb-1.5 pt-2.5 text-[11.5px] leading-snug text-muted">
            <LockIcon width={13} height={13} className="mt-px shrink-0" />
            No account: you&apos;re only ever on this device, so there&apos;s nothing to sign out of.
          </p>
        </div>
      )}
    </div>
  );
}

function ChevronIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="shrink-0 text-muted">
      <path d="m7 10 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const WIDE = "(min-width: 1024px)";
const subscribeWide = (fn: () => void) => {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", fn);
  return () => mq.removeEventListener("change", fn);
};

const COLLAPSE_KEY = "glinted.sidebar.collapsed";
const subscribeCollapse = (fn: () => void) => {
  window.addEventListener("glinted-sidebar", fn);
  return () => window.removeEventListener("glinted-sidebar", fn);
};

/**
 * A compact sidebar: icon plus label on wide screens. Below 1024px, or when collapsed, it's an
 * icon-only rail with labels on hover. Phones use the bottom tab bar instead.
 */
export function Sidebar() {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(
    subscribeCollapse,
    () => localStorage.getItem(COLLAPSE_KEY) === "1",
    () => false,
  );
  const wide = useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => true);
  const rail = collapsed || !wide;
  const toggle = () => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? "0" : "1");
    window.dispatchEvent(new Event("glinted-sidebar"));
  };

  return (
    <aside
      className={`glass sticky top-0 z-30 hidden h-dvh shrink-0 flex-col border-r border-white/70 py-4 transition-[width] duration-200 ease-[var(--ease-calm)] md:flex ${
        rail ? "w-[72px] items-center px-2" : "w-[232px] px-3"
      }`}
    >
      <ProfileButton rail={rail} />
      <nav aria-label="Main" className={`mt-4 flex flex-col gap-0.5 border-t border-border pt-4 ${rail ? "items-center" : ""}`}>
        {NAV.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-label={rail ? label : undefined}
              aria-current={active ? "page" : undefined}
              className={`group relative flex items-center rounded-[12px] text-[14px] transition-colors duration-150 ${
                rail ? "size-10 justify-center" : "h-9 gap-2.5 px-2.5"
              } ${active ? "bg-ink font-medium text-on-ink" : "text-muted hover:bg-black/[0.05] hover:text-ink"}`}
            >
              <Icon width={18} height={18} className="shrink-0" />
              {!rail && <span className="truncate">{label}</span>}
              <Tip show={rail}>{label}</Tip>
            </Link>
          );
        })}
      </nav>
      <div className={`mt-auto flex flex-col gap-2 ${rail ? "items-center" : ""}`}>
        <ThemeSwitch rail={rail} />
        {wide && (
          <button
            type="button"
            onClick={toggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={`group relative flex items-center gap-2.5 rounded-[12px] text-[13px] text-muted transition-colors duration-150 hover:bg-black/[0.05] hover:text-ink ${
              rail ? "size-10 justify-center" : "h-9 px-2.5"
            }`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden className={`shrink-0 transition-transform duration-200 ${collapsed ? "rotate-180" : ""}`}>
              <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
              <path d="M9 4.5v15M15.5 10 13 12l2.5 2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {!rail && "Collapse"}
            <Tip show={rail}>{collapsed ? "Expand" : "Collapse"}</Tip>
          </button>
        )}
      </div>
    </aside>
  );
}
