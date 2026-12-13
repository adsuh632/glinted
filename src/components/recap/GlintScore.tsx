"use client";

import { useRef, useState } from "react";
import { PRIORITY_INFO } from "@/lib/priorities";
import {
  AVERAGE_OF,
  directionText,
  PACE_RANGE,
  PART_HINT,
  PART_LABEL,
  PART_OF,
  reasonsFor,
  tipFor,
  viewFor,
  vsAverage,
  type Part,
  type Score,
} from "@/lib/score";
import type { Priority, ProgressStyle } from "@/lib/types";
import { useDismiss } from "@/lib/use-dismiss";
import { Card } from "@/components/ui";
import { ChangeHighlight } from "@/components/ChangeHighlight";

/** "How your score works", in plain words. The exact formulas are in BUILD_LOG.md. */
export function HowScoreWorks({ align = "right" }: { align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), [btn, panel]);
  return (
    <span className="relative inline-block">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls="how-score"
        onClick={() => setOpen((o) => !o)}
        className="text-[12.5px] text-muted underline decoration-dotted underline-offset-4 hover:text-ink"
      >
        How your score works
      </button>
      {open && (
        <div
          ref={panel}
          id="how-score"
          role="dialog"
          aria-label="How your score works"
          className={`fade-in absolute top-7 z-40 w-[340px] max-w-[85vw] rounded-[16px] border border-border bg-card p-4 text-left text-[13px] leading-relaxed shadow-[var(--shadow-drawer)] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <p className="font-semibold">Your Glint score, 0 to 100</p>
          <p className="mt-1.5 text-muted">
            It only looks at the priorities you picked, and it&apos;s only compared with you: your average is your last{" "}
            {AVERAGE_OF} conversations. Worked out on this device, the same way every time.
          </p>
          <ul className="mt-3 flex flex-col gap-1.5">
            <li><span className="font-medium">Fewer crutch words:</span> crutch words and check-ins per 100 words.</li>
            <li><span className="font-medium">Get to the point:</span> how long before your point, and points that came late.</li>
            <li><span className="font-medium">Pace:</span> words a minute, best between {PACE_RANGE[0]} and {PACE_RANGE[1]}.</li>
            <li><span className="font-medium">Name the feeling:</span> feelings you named vs. placeholders like “crazy”.</li>
            <li><span className="font-medium">Wider vocabulary:</span> how many different words, and vague words swapped out.</li>
            <li><span className="font-medium">Give the setup first:</span> times you jumped in before the setup.</li>
          </ul>
          <p className="mt-3 text-muted">
            Restarts, reset phrases and long blank pauses also lower <span className="font-medium text-ink">Flow</span>. Your
            score is the average of your priorities. <span className="font-medium text-ink">Picture</span> groups feelings, words
            and setup; <span className="font-medium text-ink">Flow</span> groups crutch words, getting to the point and pace.
          </p>
        </div>
      )}
    </span>
  );
}

function PartRow({ part, score, average, style, subs }: { part: Part; score: number; average: number | null; style: ProgressStyle; subs: [Priority, number][] }) {
  const delta = average == null ? null : score - average;
  const numbers = style !== "direction";
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[14px] font-semibold">
          {PART_LABEL[part]} <span className="font-normal text-muted">· {PART_HINT[part]}</span>
        </p>
        <p className="shrink-0 text-[13px] tabular-nums">
          {numbers ? <span className="font-semibold">{score}</span> : null}
          {delta != null && (
            <span className={`ml-2 ${delta > 0 ? "font-medium text-accent" : "text-muted"}`}>
              {numbers ? (delta === 0 ? "±0" : `${delta > 0 ? "+" : "−"}${Math.abs(delta)}`) : delta >= 3 ? "Up" : delta <= -3 ? "Down" : "Steady"}
            </span>
          )}
        </p>
      </div>
      <div className="relative mt-2 h-2 rounded-full bg-black/[0.06]" aria-hidden>
        <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${score}%` }} />
        {average != null && (
          <span
            className="absolute -top-1 h-4 w-0.5 rounded-full bg-ink/60"
            style={{ left: `calc(${average}% - 1px)` }}
            title={`Your average: ${average}`}
          />
        )}
      </div>
      {numbers && subs.length > 1 && (
        <p className="mt-1.5 text-[12px] text-muted">
          {subs.map(([p, v]) => `${PRIORITY_INFO[p].label} ${v}`).join(" · ")}
        </p>
      )}
    </div>
  );
}

/** The Glint score at the top of a recap: score vs. your average, the Picture/Flow breakdown, and why when it dipped. */
export function GlintScore({ history, id, style }: { history: Score[]; id: string; style: ProgressStyle }) {
  const [revealed, setRevealed] = useState(false);
  const v = viewFor(history, id);
  if (!v) return null;
  const { score, average } = v;

  if (style === "hidden" && !revealed) {
    return (
      <ChangeHighlight label="New: Glint score (hidden until you ask)" className="mt-6">
        <p className="text-[13.5px] text-muted">
          Your score is hidden.{" "}
          <button type="button" onClick={() => setRevealed(true)} className="font-medium text-accent underline-offset-4 hover:underline">
            Show score
          </button>
        </p>
      </ChangeHighlight>
    );
  }

  const below = average != null && score.total < average;
  const reasons = below ? reasonsFor(v) : [];
  const tip = below ? tipFor(v) : null;
  const numbers = style !== "direction";
  const parts = Object.keys(score.parts) as Part[];

  return (
    <ChangeHighlight label="New: Glint score with your average and a breakdown" className="mt-6">
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <div>
            <p className="text-[13px] text-muted">Glint score</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              {numbers ? (
                <>
                  <span className="font-display text-[44px] leading-none tabular-nums">{score.total}</span>
                  <span className="text-[14px] text-muted">· {vsAverage(score.total, average)}</span>
                </>
              ) : (
                <span className="font-display text-[26px] leading-tight">{directionText(score.total, average)}</span>
              )}
              {v.personalBest && (
                <span className="inline-flex items-center gap-1 self-center rounded-full bg-accent-tint px-2.5 py-0.5 text-[12px] font-semibold text-accent">
                  <span aria-hidden>★</span> Personal best
                </span>
              )}
            </div>
            {numbers && average != null && (
              <p className="mt-1 text-[12.5px] text-muted">
                Your average is {average}, from your last {v.previous} conversation{v.previous === 1 ? "" : "s"}.
              </p>
            )}
          </div>
          <HowScoreWorks />
        </div>

        <div className="mt-5 flex flex-col gap-4 border-t border-border pt-4">
          {parts.map((part) => (
            <PartRow
              key={part}
              part={part}
              score={score.parts[part]!}
              average={average == null ? null : v.partAverage[part] ?? null}
              style={style}
              subs={(Object.entries(score.subs) as [Priority, number][]).filter(([p]) => PART_OF[p] === part)}
            />
          ))}
        </div>

        {below && (reasons.length > 0 || tip) && (
          <div className="mt-5 rounded-[14px] bg-black/[0.03] p-4">
            <p className="text-[13px] font-semibold">What pulled it down</p>
            <ul className="mt-1.5 flex flex-col gap-1 text-[13.5px]">
              {reasons.map((r) => (
                <li key={r.part}>
                  <span className="font-medium">
                    {PART_LABEL[r.part]}
                    {numbers ? ` −${Math.abs(r.delta)}` : ""}:
                  </span>{" "}
                  <span className="text-muted">{r.because.length ? r.because.join(", ") : "a little below your usual"}</span>
                </li>
              ))}
            </ul>
            {tip && (
              <p className="mt-3 flex gap-2 text-[13.5px]">
                <span aria-hidden className="orb mt-0.5 inline-block size-4 shrink-0" />
                <span>{tip}</span>
              </p>
            )}
          </div>
        )}
      </Card>
    </ChangeHighlight>
  );
}
