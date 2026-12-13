"use client";

import { useState } from "react";
import { AVERAGE_OF, directionText, viewFor, type Score } from "@/lib/score";
import type { ProgressStyle } from "@/lib/types";
import { Card } from "@/components/ui";
import { HowScoreWorks } from "@/components/recap/GlintScore";

const W = 720;
const H = 220;
const PAD = { l: 34, r: 16, t: 16, b: 28 };

/** Your Glint score over your last 10 or 30 conversations, with your average and personal bests. */
export function ScoreTrend({ history, style }: { history: Score[]; style: ProgressStyle }) {
  const [n, setN] = useState<10 | 30>(10);
  const [hover, setHover] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  const head = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-[16px] font-semibold">Your Glint score</h2>
        <p className="mt-1 text-[13px] text-muted">
          Each dot is one conversation. Compared only with you.
        </p>
      </div>
      <div className="flex items-center gap-3">
        <HowScoreWorks />
        <div role="radiogroup" aria-label="How many conversations" className="flex rounded-full border border-border bg-white/70 p-1">
          {([10, 30] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={n === k}
              onClick={() => setN(k)}
              className={`rounded-full px-3 py-1 text-[12.5px] transition-colors duration-150 ${n === k ? "bg-ink text-on-ink" : "text-muted hover:text-ink"}`}
            >
              Last {k}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  if (history.length === 0) {
    return (
      <Card className="p-5">
        {head}
        <p className="mt-4 text-[14px] text-muted">Your score shows up here after your first analyzed conversation.</p>
      </Card>
    );
  }

  if (style === "hidden" && !revealed) {
    return (
      <Card className="p-5">
        {head}
        <p className="mt-4 text-[13.5px] text-muted">
          Your score is hidden.{" "}
          <button type="button" onClick={() => setRevealed(true)} className="font-medium text-accent underline-offset-4 hover:underline">
            Show score
          </button>
        </p>
      </Card>
    );
  }

  const shown = history.slice(-n);
  const views = shown.map((s) => viewFor(history, s.id)!);
  const recent = history.slice(-AVERAGE_OF);
  const average = Math.round(recent.reduce((a, s) => a + s.total, 0) / recent.length);
  const latest = shown[shown.length - 1];
  const numbers = style !== "direction";

  const x = (i: number) => PAD.l + (shown.length === 1 ? (W - PAD.l - PAD.r) / 2 : (i / (shown.length - 1)) * (W - PAD.l - PAD.r));
  const y = (v: number) => PAD.t + (1 - v / 100) * (H - PAD.t - PAD.b);
  const path = shown.map((s, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(s.total).toFixed(1)}`).join(" ");
  const bests = views.filter((v) => v.personalBest).length;
  const h = hover != null ? shown[hover] : null;
  const hv = hover != null ? views[hover] : null;

  return (
    <Card className="p-5">
      {head}
      <div className="mt-4 flex flex-wrap gap-8">
        <div>
          <p className="text-[12.5px] text-muted">Latest</p>
          <p className="text-[26px] font-semibold tabular-nums">
            {numbers ? latest.total : directionText(latest.total, views[views.length - 1].average)}
          </p>
        </div>
        {numbers && (
          <div>
            <p className="text-[12.5px] text-muted">Your average (last {Math.min(AVERAGE_OF, history.length)})</p>
            <p className="text-[26px] font-semibold tabular-nums text-muted">{average}</p>
          </div>
        )}
        <div>
          <p className="text-[12.5px] text-muted">Personal bests</p>
          <p className="text-[26px] font-semibold tabular-nums text-muted">{bests}</p>
        </div>
      </div>

      <div className="relative mt-2">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full"
          role="img"
          aria-label={`Glint score for your last ${shown.length} conversations${numbers ? `: ${shown.map((s) => s.total).join(", ")}. Your average is ${average}.` : "."}`}
          onPointerLeave={() => setHover(null)}
        >
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--color-border)" strokeWidth={1} />
              {numbers && (
                <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--color-muted)">
                  {v}
                </text>
              )}
            </g>
          ))}
          <line
            x1={PAD.l}
            x2={W - PAD.r}
            y1={y(average)}
            y2={y(average)}
            stroke="var(--color-ink)"
            strokeOpacity={0.5}
            strokeWidth={1.5}
            strokeDasharray="5 5"
          />
          <path d={path} fill="none" stroke="var(--color-accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {hover != null && (
            <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-ink)" strokeOpacity={0.15} strokeWidth={1} />
          )}
          {shown.map((s, i) => {
            const best = views[i].personalBest;
            return (
              <g key={s.id}>
                {best ? (
                  <path
                    d={star(x(i), y(s.total), 8)}
                    fill="var(--color-accent)"
                    stroke="var(--color-card, white)"
                    strokeWidth={2}
                  />
                ) : (
                  <circle cx={x(i)} cy={y(s.total)} r={hover === i ? 5.5 : 4} fill="var(--color-accent)" stroke="var(--color-card, white)" strokeWidth={2} />
                )}
                {/* Bigger than the mark, so it's easy to hover. */}
                <rect
                  x={x(i) - Math.max(10, (W - PAD.l - PAD.r) / Math.max(1, shown.length) / 2)}
                  y={PAD.t}
                  width={Math.max(20, (W - PAD.l - PAD.r) / Math.max(1, shown.length))}
                  height={H - PAD.t - PAD.b}
                  fill="transparent"
                  onPointerEnter={() => setHover(i)}
                />
              </g>
            );
          })}
          <text x={W - PAD.r} y={y(average) - 6} textAnchor="end" fontSize={11} fill="var(--color-muted)">
            {numbers ? `Average ${average}` : "Your average"}
          </text>
        </svg>
        {h && hv && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-[10px] bg-ink px-3 py-2 text-[12.5px] leading-snug text-on-ink shadow-[var(--shadow-drawer)]"
            style={{ left: `${(x(hover!) / W) * 100}%`, top: 0 }}
          >
            <p className="font-semibold">
              {numbers ? `Score ${h.total}` : directionText(h.total, hv.average)}
              {hv.personalBest ? " · ★ Personal best" : ""}
            </p>
            <p className="opacity-75">{new Date(h.createdAt).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</p>
          </div>
        )}
      </div>

      <p className="mt-2 flex flex-wrap items-center gap-4 text-[12px] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full bg-accent" /> Your score
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="16" height="4" aria-hidden><line x1="0" x2="16" y1="2" y2="2" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" /></svg>
          Your average
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="text-accent">★</span> Personal best
        </span>
      </p>
    </Card>
  );
}

function star(cx: number, cy: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join("L")}Z`;
}
