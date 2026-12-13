"use client";

import { useState } from "react";

export interface Bar {
  key: string;
  label: string; // axis label, e.g. "Mon"
  fullLabel: string; // tooltip / table, e.g. "Monday, Dec 8"
  value: number;
  note?: string; // e.g. "2 conversations"
}

/**
 * Single-series column chart: one accent hue, columns capped at 24px with a 4px rounded
 * top, square at the baseline, recessive axis, per-bar hover/focus tooltip and a table
 * view for screen readers.
 */
export function BarChart({
  bars,
  unit,
  height = 168,
  highlight,
}: {
  bars: Bar[];
  unit: string;
  height?: number;
  /** A bar to pick out in the accent (e.g. today); the rest are a soft tint. */
  highlight?: string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...bars.map((b) => b.value));
  // Round the top of the scale to a clean number.
  const step = max <= 5 ? 1 : max <= 20 ? 5 : max <= 50 ? 10 : 25;
  const top = Math.ceil(max / step) * step;
  const many = bars.length > 14;
  const activeIndex = bars.findIndex((b) => b.key === hover);
  const active = activeIndex >= 0 ? bars[activeIndex] : null;

  return (
    <div className="relative">
      <div className="flex gap-3">
        {/* y-axis: just the top value and zero, recessive */}
        <div className="flex flex-col justify-between pb-6 text-right text-[12px] tabular-nums text-muted" style={{ height }} aria-hidden>
          <span>{top}</span>
          <span>0</span>
        </div>
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border" aria-hidden />
          <div className="pointer-events-none absolute inset-x-0 border-t border-border" style={{ top: height - 24 }} aria-hidden />
          <div className="flex items-end justify-between gap-[2px]" style={{ height }} role="img" aria-label={`${unit} per day`}>
            {bars.map((b, i) => {
              const h = b.value === 0 ? 0 : Math.max(3, ((height - 24) * b.value) / top);
              const showLabel = !many || i % 5 === 0 || i === bars.length - 1;
              return (
                <button
                  key={b.key}
                  type="button"
                  aria-label={`${b.fullLabel}: ${b.value} ${unit}${b.note ? `, ${b.note}` : ""}`}
                  onMouseEnter={() => setHover(b.key)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(b.key)}
                  onBlur={() => setHover(null)}
                  className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-[6px] outline-offset-0"
                >
                  <span
                    className={`bar-grow block w-full max-w-[24px] rounded-t-[4px] transition-colors duration-150 ${
                      hover
                        ? hover === b.key ? "bg-accent" : "bg-accent/25"
                        : !highlight || highlight === b.key ? "bg-accent" : "bg-accent/30"
                    }`}
                    style={{ height: h, animationDelay: `${i * 25}ms` }}
                  />
                  <span className={`mt-2 h-4 text-[12px] leading-4 ${hover === b.key || highlight === b.key ? "font-medium text-ink" : "text-muted"}`}>
                    {showLabel ? (highlight === b.key && !many ? "Today" : b.label) : ""}
                  </span>
                </button>
              );
            })}
          </div>
          {active && (
            <div
              role="tooltip"
              style={{ left: `clamp(80px, ${((activeIndex + 0.5) / bars.length) * 100}%, calc(100% - 80px))` }}
              className="pointer-events-none absolute -top-2 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-[10px] bg-ink px-3 py-2 text-[12.5px] text-on-ink shadow-[0_8px_24px_-8px_rgb(24_24_27/0.35)]"
            >
              <span className="font-medium">{active.fullLabel}</span> · {active.value} {unit}
              {active.note && <span className="text-on-ink/60"> · {active.note}</span>}
            </div>
          )}
        </div>
      </div>
      <table className="sr-only">
        <caption>{unit} per day</caption>
        <thead>
          <tr><th>Day</th><th>{unit}</th></tr>
        </thead>
        <tbody>
          {bars.map((b) => (
            <tr key={b.key}><td>{b.fullLabel}</td><td>{b.value}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
