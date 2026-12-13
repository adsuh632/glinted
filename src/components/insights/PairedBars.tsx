"use client";

import { useState } from "react";

export interface Pair {
  key: string;
  label: string;
  fullLabel: string;
  cur: number;
  prev: number;
}

/**
 * Two bars per day: last week (soft) beside this week (accent). Legend always shown, both
 * series direct-labeled on hover, and a table for screen readers.
 */
export function PairedBars({
  pairs,
  unit,
  curLabel = "This week",
  prevLabel = "Last week",
  height = 168,
}: {
  pairs: Pair[];
  unit: string;
  curLabel?: string;
  prevLabel?: string;
  height?: number;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...pairs.flatMap((p) => [p.cur, p.prev]));
  const step = max <= 5 ? 1 : max <= 20 ? 5 : 10;
  const top = Math.ceil(max / step) * step;
  const plot = height - 24;
  const ai = pairs.findIndex((p) => p.key === hover);
  const active = ai >= 0 ? pairs[ai] : null;
  const bar = (v: number) => (v === 0 ? 0 : Math.max(3, (plot * v) / top));

  return (
    <div className="relative">
      <div className="mb-3 flex gap-4 text-[12.5px] text-muted" aria-hidden>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-accent" /> {curLabel}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-accent/30" /> {prevLabel}
        </span>
      </div>
      <div className="flex gap-3">
        <div className="flex flex-col justify-between pb-6 text-right text-[12px] tabular-nums text-muted" style={{ height }} aria-hidden>
          <span>{top}</span>
          <span>0</span>
        </div>
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border" aria-hidden />
          <div className="pointer-events-none absolute inset-x-0 border-t border-border" style={{ top: plot }} aria-hidden />
          <div className="flex items-end justify-between gap-2" style={{ height }} role="img" aria-label={`${unit}, ${curLabel.toLowerCase()} vs ${prevLabel.toLowerCase()}`}>
            {pairs.map((p) => {
              const dim = hover && hover !== p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  aria-label={`${p.fullLabel}: ${p.cur} ${curLabel.toLowerCase()}, ${p.prev} ${prevLabel.toLowerCase()}`}
                  onMouseEnter={() => setHover(p.key)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(p.key)}
                  onBlur={() => setHover(null)}
                  className={`flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-[6px] transition-opacity duration-150 ${dim ? "opacity-40" : ""}`}
                >
                  <span className="flex items-end gap-[2px]">
                    <span className="bar-grow block w-[10px] rounded-t-[4px] bg-accent/30 sm:w-[12px]" style={{ height: bar(p.prev) }} />
                    <span className="bar-grow block w-[10px] rounded-t-[4px] bg-accent sm:w-[12px]" style={{ height: bar(p.cur) }} />
                  </span>
                  <span className={`mt-2 h-4 text-[12px] leading-4 ${hover === p.key ? "text-ink" : "text-muted"}`}>{p.label}</span>
                </button>
              );
            })}
          </div>
          {active && (
            <div
              role="tooltip"
              style={{ left: `clamp(80px, ${((ai + 0.5) / pairs.length) * 100}%, calc(100% - 80px))` }}
              className="pointer-events-none absolute -top-2 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-[10px] bg-ink px-3 py-2 text-[12.5px] text-on-ink shadow-[0_8px_24px_-8px_rgb(24_24_27/0.35)]"
            >
              <span className="font-medium">{active.fullLabel}</span> · {active.cur} {curLabel.toLowerCase()}
              <span className="text-on-ink/60"> · {active.prev} {prevLabel.toLowerCase()}</span>
            </div>
          )}
        </div>
      </div>
      <table className="sr-only">
        <caption>{unit}</caption>
        <thead>
          <tr><th>Day</th><th>{curLabel}</th><th>{prevLabel}</th></tr>
        </thead>
        <tbody>
          {pairs.map((p) => (
            <tr key={p.key}><td>{p.fullLabel}</td><td>{p.cur}</td><td>{p.prev}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
