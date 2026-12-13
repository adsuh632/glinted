"use client";

import { useId, useState } from "react";
import type { Change } from "@/lib/stats";

/** A small rounded pill with the change, green for better and soft red for worse. */
export function TrendPill({ change, period }: { change: Change | null; period: string }) {
  if (!change) return <span className="text-[12px] text-muted">{period}</span>;
  const tone =
    change.tone === "good" ? "bg-good/10 text-good" : change.tone === "bad" ? "bg-bad/10 text-bad" : "bg-black/[0.05] text-muted";
  return (
    <span className="inline-flex items-center gap-2 text-[12px]">
      <span className={`rounded-full px-2 py-0.5 font-semibold tabular-nums ${tone}`}>{change.short ?? change.text}</span>
      <span className="text-muted">{period}</span>
    </span>
  );
}

/** One dot per conversation: filled when it did the thing, hollow when it didn't. Hover for the title. */
export function StoryDots({ items }: { items: { id: string; title: string; hit: boolean }[] }) {
  if (!items.length) return <p className="text-[12.5px] text-muted">Record a story to fill this in.</p>;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={`${items.filter((i) => i.hit).length} of ${items.length} stories`}>
      {items.map((it) => (
        <li key={it.id} title={`${it.title}: ${it.hit ? "yes" : "not this time"}`} className="group relative">
          <span
            className={`block size-5 rounded-full transition-transform duration-150 group-hover:scale-125 ${
              it.hit ? "bg-accent" : "border-[1.5px] border-accent/40 bg-transparent"
            }`}
          />
          <span className="sr-only">
            {it.title}: {it.hit ? "yes" : "not this time"}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Where your pace sits from slow to fast. There's no right speed, so no target band, just a marker. */
export function PaceGauge({ wpm }: { wpm: number | null }) {
  const MIN = 60;
  const MAX = 220;
  const pos = wpm == null ? null : Math.min(1, Math.max(0, (wpm - MIN) / (MAX - MIN)));
  return (
    <div>
      <div
        className="relative h-2.5 rounded-full"
        style={{ background: "linear-gradient(90deg, var(--color-iris-4), var(--color-iris-2), var(--color-iris-3))" }}
        role="img"
        aria-label={wpm == null ? "No pace yet" : `${wpm} words per minute, on a scale from slow (${MIN}) to fast (${MAX})`}
      >
        {pos != null && (
          <span
            className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-accent shadow-[0_2px_8px_rgb(0_0_0/0.2)] transition-[left] duration-500"
            style={{ left: `${pos * 100}%` }}
          />
        )}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted">
        <span>Slow</span>
        <span>Conversational</span>
        <span>Fast</span>
      </div>
    </div>
  );
}

export function paceWord(wpm: number | null) {
  if (wpm == null) return "No pace yet";
  if (wpm < 110) return "Slow and steady";
  if (wpm < 165) return "Easy to follow";
  if (wpm < 195) return "Brisk";
  return "Very quick";
}

/**
 * Columns of dots, one column per day. Filled dots are this period, faint rings behind show the
 * same day last period. Hover a column for the exact numbers.
 */
export function DotColumns({
  days,
  rows = 8,
  unit,
  compact = false,
}: {
  days: { label: string; full: string; cur: number | null; prev: number | null; today?: boolean }[];
  rows?: number;
  unit: string;
  compact?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.flatMap((d) => [d.cur ?? 0, d.prev ?? 0]));
  const scale = (v: number | null) => (v == null || v === 0 ? 0 : Math.max(1, Math.round((v / max) * rows)));
  const dot = compact ? 6 : 10;
  const gap = compact ? 3 : 5;
  const id = useId();
  return (
    <div className="relative">
      <div className={`flex items-end ${compact ? "gap-1" : "justify-between gap-1.5"}`} role="img" aria-labelledby={`${id}-t`}>
        {days.map((d, i) => {
          const c = scale(d.cur);
          const p = scale(d.prev);
          return (
            <div
              key={i}
              className="flex flex-1 flex-col items-center"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <div className="flex flex-col-reverse items-center" style={{ gap }}>
                {Array.from({ length: rows }, (_, r) => {
                  const filled = r < c;
                  const ghost = !filled && r < p;
                  return (
                    <span
                      key={r}
                      className={`rounded-full transition-colors duration-150 ${
                        filled
                          ? d.today
                            ? "bg-accent"
                            : hover === i
                              ? "bg-accent"
                              : "bg-accent/55"
                          : ghost
                            ? "border border-accent/35"
                            : "bg-black/[0.04]"
                      }`}
                      style={{ width: dot, height: dot }}
                    />
                  );
                })}
              </div>
              {!compact && (
                <span className={`mt-2 text-[11.5px] ${d.today ? "font-semibold text-ink" : "text-muted"}`}>
                  {d.today ? "Today" : d.label}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {hover != null && !compact && (
        <div
          className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-[10px] bg-[#15151b] px-3 py-2 text-[12px] text-[#fff] shadow-lg"
          style={{ left: `${((hover + 0.5) / days.length) * 100}%` }}
        >
          <p className="font-semibold">{days[hover].full}</p>
          <p>This period: {days[hover].cur ?? "nothing recorded"}</p>
          <p className="text-[#fff]/70">Before: {days[hover].prev ?? "nothing recorded"}</p>
        </div>
      )}
      <p id={`${id}-t`} className="sr-only">
        {unit}:{" "}
        {days.map((d) => `${d.full} ${d.cur ?? "none"} (before ${d.prev ?? "none"})`).join("; ")}
      </p>
    </div>
  );
}

/** A soft filled curve that sits behind a big number, like a background wash. */
export function SoftArea({ values, className = "" }: { values: number[]; className?: string }) {
  const id = useId().replace(/:/g, "");
  if (values.length < 2) return null;
  const W = 200;
  const H = 60;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - 6 - ((v - min) / span) * (H - 16)] as const);
  // Smooth with simple midpoint curves.
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    d += ` C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}`;
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden className={className}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L ${W} ${H} L 0 ${H} Z`} fill={`url(#g${id})`} />
      <path d={d} fill="none" stroke="var(--color-accent)" strokeOpacity="0.6" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
