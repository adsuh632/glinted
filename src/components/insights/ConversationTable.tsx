"use client";

import Link from "next/link";
import { visibleFlags } from "@/lib/flags";
import { formatDay } from "@/lib/metrics";
import { PRIORITY_INFO } from "@/lib/priorities";
import { crutchCounts, sum } from "@/lib/stats";
import type { Conversation, Priority } from "@/lib/types";
import { PRIORITY_STYLE, Shape } from "../Shape";

const TTP_GOAL = 40;

interface Col {
  key: string;
  priority: Priority | null;
  label: string;
  value: (c: Conversation) => number;
  format: (v: number) => string;
  /** Upper end of the inline bar's scale. */
  max: (rows: Conversation[]) => number;
  /** A marker on the bar, like the 40-second goal. */
  goal?: number;
}

function columns(crutchWords: string[]): Col[] {
  const crutchPerMin = (c: Conversation) => sum(crutchCounts(c, crutchWords)) / Math.max(c.durationSec / 60, 0.1);
  return [
    {
      key: "ttp",
      priority: "get-to-the-point",
      label: "Got to the point",
      value: (c) => c.metrics.timeToPointSec,
      format: (v) => `${v}s`,
      max: (r) => Math.max(TTP_GOAL * 1.5, ...r.map((c) => c.metrics.timeToPointSec)),
      goal: TTP_GOAL,
    },
    {
      key: "crutch",
      priority: "fewer-crutch-words",
      label: "Crutch words / min",
      value: crutchPerMin,
      format: (v) => v.toFixed(1),
      max: (r) => Math.max(1, ...r.map(crutchPerMin)),
    },
    {
      key: "wpm",
      priority: "pace",
      label: "Words / min",
      value: (c) => c.metrics.wpm,
      format: (v) => `${Math.round(v)}`,
      max: (r) => Math.max(200, ...r.map((c) => c.metrics.wpm)),
    },
    {
      key: "vocab",
      priority: "wider-vocabulary",
      label: "Different words",
      value: (c) => c.metrics.uniqueRatio * 100,
      format: (v) => `${Math.round(v)}%`,
      max: () => 100,
    },
  ];
}

/**
 * Each conversation's numbers side by side, as a number plus a small bar, so the table
 * reads both ways. Columns for the user's priorities come first and in full color;
 * the rest are muted, since they're only information.
 */
export function ConversationTable({
  rows,
  priorities,
  crutchWords,
}: {
  rows: Conversation[];
  priorities: Priority[];
  crutchWords: string[];
}) {
  const cols = columns(crutchWords).sort(
    (a, b) => Number(!!b.priority && priorities.includes(b.priority)) - Number(!!a.priority && priorities.includes(a.priority)),
  );
  return (
    <div className="-mx-5 mt-4 overflow-x-auto px-5">
      <table className="w-full min-w-[760px] border-separate border-spacing-0 text-left text-[13.5px]">
        <thead>
          <tr className="text-[12px] text-muted">
            <th scope="col" className="pb-2 pr-4 font-medium">Conversation</th>
            {cols.map((c) => {
              const mine = !!c.priority && priorities.includes(c.priority);
              return (
                <th key={c.key} scope="col" className={`pb-2 pr-4 font-medium ${mine ? "text-ink" : ""}`}>
                  <span className="flex items-center gap-1.5">
                    {mine && c.priority && <Shape priority={c.priority} size={13} />}
                    {c.label}
                  </span>
                </th>
              );
            })}
            <th scope="col" className="pb-2 text-right font-medium">Moments</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="group">
              <th scope="row" className="border-t border-border py-3 pr-4 font-normal">
                <Link href={`/conversations/${r.id}`} className="block max-w-[220px] truncate font-medium hover:underline">
                  {r.title}
                </Link>
                <span className="text-[12px] text-muted">{formatDay(r.createdAt)}{r.isSample ? " · Sample" : ""}</span>
              </th>
              {cols.map((c) => {
                const v = c.value(r);
                const max = c.max(rows);
                const mine = !!c.priority && priorities.includes(c.priority);
                const ps = c.priority ? PRIORITY_STYLE[c.priority] : null;
                return (
                  <td key={c.key} className="border-t border-border py-3 pr-4 align-middle">
                    <div className="flex items-center gap-2.5">
                      <span className={`w-11 shrink-0 tabular-nums ${mine ? "font-semibold" : "text-muted"}`}>{c.format(v)}</span>
                      <span className="relative h-1.5 w-full min-w-[60px] rounded-full bg-black/[0.05]" aria-hidden>
                        <span
                          className="absolute inset-y-0 left-0 rounded-full"
                          style={{
                            width: `${Math.min(100, (v / max) * 100)}%`,
                            background: mine && ps ? `linear-gradient(90deg, ${ps.from}, ${ps.to})` : "var(--color-muted)",
                            opacity: mine ? 1 : 0.35,
                          }}
                        />
                        {c.goal != null && (
                          <span
                            className="absolute -top-1 h-3.5 w-[2px] rounded-full bg-ink/60"
                            style={{ left: `${(c.goal / max) * 100}%` }}
                            title={`Goal: within ${c.goal}s`}
                          />
                        )}
                      </span>
                    </div>
                  </td>
                );
              })}
              <td className="border-t border-border py-3 text-right tabular-nums">
                {r.analysisError ? <span className="text-muted">—</span> : visibleFlags(r, priorities).length}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[12px] text-muted">
        The line on “Got to the point” marks {TTP_GOAL} seconds. {priorities.length ? `Your priorities: ${priorities.map((p) => PRIORITY_INFO[p].label).join(", ")}.` : ""}
      </p>
    </div>
  );
}
