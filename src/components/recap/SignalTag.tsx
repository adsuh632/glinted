import type { SVGProps } from "react";
import { SIGNAL_INFO, SIGNAL_LABEL } from "@/lib/priorities";
import type { Signal } from "@/lib/types";

type P = SVGProps<SVGSVGElement>;
const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

/** One small icon per signal, so the type reads even without color. */
const ICONS: Record<Signal, (p: P) => React.ReactNode> = {
  // a speech bubble with a question mark
  "check-in": (p) => (
    <svg {...base} {...p}><path d="M5 5h14v10H10l-5 4z" /><path d="M10.5 8.5a1.6 1.6 0 1 1 2.2 1.5c-.5.2-.7.6-.7 1.1M12 13.2v.1" /></svg>
  ),
  // two arrows going round
  repeat: (p) => (
    <svg {...base} {...p}><path d="M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4" /></svg>
  ),
  // an arrow turning back
  restart: (p) => (
    <svg {...base} {...p}><path d="M4 4v5h5" /><path d="M5.5 15a7 7 0 1 0 1-7.5L4 9" /></svg>
  ),
  // a squiggle
  "reset-phrase": (p) => (
    <svg {...base} {...p}><path d="M3 12c1.5-3 3-3 4.5 0s3 3 4.5 0 3-3 4.5 0 3 3 4.5 0" /></svg>
  ),
  // a cloud
  "vague-feeling": (p) => (
    <svg {...base} {...p}><path d="M7 18h10a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 18z" /></svg>
  ),
  // a map pin
  "missing-setup": (p) => (
    <svg {...base} {...p}><path d="M12 21s-6-5.4-6-10.5a6 6 0 0 1 12 0C18 15.6 12 21 12 21z" /><circle cx="12" cy="10.5" r="2" /></svg>
  ),
  // a clock
  "late-point": (p) => (
    <svg {...base} {...p}><circle cx="12" cy="12" r="8" /><path d="M12 7.5V12l3 2" /></svg>
  ),
};

export function SignalIcon({ signal, size = 12, ...p }: { signal: Signal; size?: number } & P) {
  return ICONS[signal]({ width: size, height: size, ...p });
}

/**
 * The signal type, as a small tinted tag. The tint and icon follow the type everywhere;
 * the label text stays in the ink color so it's always readable.
 */
export function SignalTag({ signal, size = "sm", className = "" }: { signal: Signal; size?: "sm" | "md"; className?: string }) {
  const hue = SIGNAL_INFO[signal].hue;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full font-medium leading-none text-ink no-underline ${
        size === "sm" ? "px-1.5 py-[3px] text-[11px]" : "px-2.5 py-1 text-[12.5px]"
      } ${className}`}
      style={{ background: `color-mix(in oklab, ${hue} 15%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${hue} 28%, transparent)` }}
    >
      <span style={{ color: hue }} className="inline-flex">
        <SignalIcon signal={signal} size={size === "sm" ? 11 : 13} />
      </span>
      {SIGNAL_LABEL[signal]}
    </span>
  );
}
