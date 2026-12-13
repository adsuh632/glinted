"use client";

import { useId } from "react";
import type { WordCard } from "@/lib/stats";

const TILES = ["--color-iris-1", "--color-iris-2", "--color-iris-3", "--color-iris-4"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** A tiny line of the last 7 days. The last point (today) gets a dot. */
function Sparkline({ values, label }: { values: number[]; label: string }) {
  const id = useId().replace(/:/g, "");
  const w = 120;
  const h = 32;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 3 - (v / max) * (h - 6)] as const);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={label} className="overflow-visible">
      <defs>
        <linearGradient id={`s${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--color-accent)" stopOpacity="0.22" />
          <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${h} ${line} ${w},${h}`} fill={`url(#s${id})`} />
      <polyline points={line} fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={lx} cy={ly} r="3" fill="var(--color-accent)" stroke="var(--color-card)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Home's row of "words you say most": the word, today's count, the trend, and a week of sparkline. */
export function WordCards({ cards, now }: { cards: WordCard[]; now: number }) {
  const today = new Date(now).getDay();
  const dayNames = Array.from({ length: 7 }, (_, i) => DAYS[(today - 6 + i + 7) % 7]);
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((c, i) => {
        const down = c.change != null && c.change < 0;
        const up = c.change != null && c.change > 0;
        const tint = `var(${TILES[i % TILES.length]})`;
        const spark = `Last 7 days: ${c.spark.map((v, d) => `${dayNames[d]} ${v}`).join(", ")}`;
        return (
          <li
            key={c.word}
            className="relative flex flex-col overflow-hidden rounded-card border border-white/80 p-5 shadow-[var(--shadow-card)]"
            style={{
              background: `linear-gradient(155deg, color-mix(in oklab, var(--color-white) 92%, transparent) 35%, color-mix(in oklab, ${tint} 38%, var(--color-white)))`,
            }}
          >
            <p className="truncate font-display text-[26px] leading-tight">“{c.word}”</p>
            <p className="mt-2 flex items-baseline gap-1.5">
              <span className="text-[22px] font-semibold tabular-nums leading-none">{c.today}</span>
              <span className="text-[13px] text-muted">today</span>
            </p>
            <p
              className={`mt-1.5 text-[12.5px] font-medium tabular-nums ${down ? "text-good" : up ? "text-bad" : "text-muted"}`}
            >
              {c.change == null ? (
                <span className="font-normal">{c.week}× this week</span>
              ) : c.change === 0 ? (
                "Same as last week"
              ) : (
                <>
                  <span aria-hidden>{down ? "↓" : "↑"}</span> {Math.abs(c.change)}%
                  <span className="sr-only">{down ? " fewer" : " more"}</span>
                  <span className="font-normal text-muted"> vs last week</span>
                </>
              )}
            </p>
            <div className="mt-4">
              <Sparkline values={c.spark} label={spark} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
