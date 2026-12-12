"use client";

import { useId } from "react";

/**
 * A donut showing one share (like "2 of 3 stories"), drawn as a gradient arc on a soft
 * track. The number and its meaning are always printed in the middle and below, so the
 * arc is never the only way to read it.
 */
export function Ring({
  value,
  size = 132,
  stroke = 12,
  from = "var(--color-iris-1)",
  to = "var(--color-iris-3)",
  children,
}: {
  /** 0–1, or null when there's nothing to show yet. */
  value: number | null;
  size?: number;
  stroke?: number;
  from?: string;
  to?: string;
  children?: React.ReactNode;
}) {
  const id = useId().replace(/:/g, "");
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = value == null ? 0 : Math.max(0, Math.min(1, value));
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="-rotate-90">
        <defs>
          <linearGradient id={`r${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={from} />
            <stop offset="1" stopColor={to} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-black)" strokeOpacity="0.06" strokeWidth={stroke} />
        {v > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={`url(#r${id})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${c * v} ${c}`}
            className="transition-[stroke-dasharray] duration-700 ease-[var(--ease-calm)]"
          />
        )}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}
