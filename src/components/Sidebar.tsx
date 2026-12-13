"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { APP_NAME } from "@/lib/brand";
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

/** Your initials on the iridescent orb. Falls back to a person icon with no name set. */
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const ini = initials(name);
  return (
    <span
      aria-hidden
      className="orb grid shrink-0 place-items-center font-semibold text-[#2a2440]"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {ini || <ProfileIcon width={size * 0.5} height={size * 0.5} />}
    </span>
  );
}

/** A label that slides out to the right of a rail icon on hover or keyboard focus. */
function Tip({ children }: { children: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 translate-x-[-4px] whitespace-nowrap rounded-[8px] bg-ink px-2.5 py-1 text-[12.5px] font-medium text-on-ink opacity-0 shadow-[var(--shadow-card)] transition-[opacity,transform] duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
    >
      {children}
    </span>
  );
}

function ThemeToggle() {
  const settings = useSettings();
  if (!settings) return <span className="size-10" />;
  const dark = resolveTheme(settings.theme) === "dark";
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      type="button"
      onClick={() => saveSettings({ theme: dark ? "light" : "dark" })}
      aria-label={label}
      className="group relative grid size-10 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-white/70 hover:text-ink"
    >
      {dark ? <SunIcon /> : <MoonIcon />}
      <Tip>{dark ? "Light mode" : "Dark mode"}</Tip>
    </button>
  );
}

function ProfileMenu() {
  const settings = useSettings();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const name = settings?.name ?? "";
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={name ? `Your profile, ${name}` : "Your profile"}
        className="group relative rounded-full transition-transform duration-150 hover:scale-105"
      >
        <Avatar name={name} size={38} />
        {!open && <Tip>{name || "Your profile"}</Tip>}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Profile"
          className="glass fade-in absolute bottom-0 left-full z-50 ml-3 w-[260px] rounded-[18px] border border-white/80 p-4 shadow-[var(--shadow-drawer)]"
        >
          <div className="flex items-center gap-3">
            <Avatar name={name} size={44} />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold">{name || "Add your name"}</p>
              <p className="text-[12.5px] text-muted">{settings?.priorities.length ?? 0} priorities picked</p>
            </div>
          </div>
          <Link
            href="/settings#profile"
            onClick={() => setOpen(false)}
            className="mt-3 flex w-full items-center justify-center rounded-full border border-border bg-white/80 px-3 py-1.5 text-[13.5px] font-medium hover:bg-white"
          >
            Edit profile
          </Link>
          <Link
            href="/welcome#demo"
            onClick={() => setOpen(false)}
            className="mt-2 flex w-full items-center justify-center rounded-full px-3 py-1.5 text-[13.5px] text-muted hover:bg-black/[0.04] hover:text-ink"
          >
            See the demo and how glinted works
          </Link>
          <p className="mt-3 flex items-start gap-2 border-t border-border pt-3 text-[12px] leading-snug text-muted">
            <LockIcon width={14} height={14} className="mt-px shrink-0" />
            Your conversations and their audio are saved only on this device. Transcripts are
            sent to AI for analysis and aren&apos;t stored there.
          </p>
        </div>
      )}
    </div>
  );
}

/** A slim icon rail, per the moodboard: labels appear on hover so the page gets the room. */
export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="glass sticky top-0 z-30 hidden h-dvh w-[76px] shrink-0 flex-col items-center border-r border-white/70 py-5 md:flex">
      <Link href="/" aria-label={`${APP_NAME} home`} className="group relative grid size-10 place-items-center">
        <span aria-hidden className="orb orb-drift inline-block size-7" />
        <Tip>{APP_NAME}</Tip>
      </Link>
      <nav aria-label="Main" className="mt-6 flex flex-col items-center gap-1.5 border-t border-border pt-6">
        {NAV.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={`group relative grid size-11 place-items-center rounded-full transition-colors duration-150 ${
                active
                  ? "bg-ink text-on-ink shadow-[0_6px_16px_-6px_rgb(20_20_40/0.45)]"
                  : "text-muted hover:bg-white/70 hover:text-ink"
              }`}
            >
              <Icon width={19} height={19} />
              <Tip>{label}</Tip>
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto flex flex-col items-center gap-3">
        <ThemeToggle />
        <ProfileMenu />
      </div>
    </aside>
  );
}
