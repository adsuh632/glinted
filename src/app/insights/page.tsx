"use client";

import { useState } from "react";
import { PRIORITY_INFO } from "@/lib/priorities";
import { buildSamples } from "@/lib/sample-data";
import { addConversations, useConversations, useSettings } from "@/lib/storage";
import {
  crutchesPerDay,
  describeChange,
  inRange,
  periodBounds,
  prevLabel,
  priorityStat,
  sum,
  totalCrutches,
  wordsToTry,
  type Range,
} from "@/lib/stats";
import { PRIORITIES } from "@/lib/types";
import { useNow } from "@/lib/use-now";
import { usePatterns } from "@/lib/use-patterns";
import { BarChart } from "@/components/BarChart";
import { CountUp } from "@/components/CountUp";
import { PatternCards } from "@/components/insights/PatternCards";
import { Shape } from "@/components/Shape";
import { Button, Card, PageBody, PageHeader, Skeleton } from "@/components/ui";

const RANGES: { id: Range; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

export default function InsightsPage() {
  const settings = useSettings();
  const conversations = useConversations();
  const [range, setRange] = useState<Range>("week");
  const now = useNow();
  const { ai } = usePatterns();

  const header = (
    <PageHeader
      title="Insights"
      subtitle="Only your priorities are tracked as progress. Everything else is just information."
      right={
        <div role="radiogroup" aria-label="Time range" className="flex rounded-[12px] border border-border bg-card p-1">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={range === r.id}
              onClick={() => setRange(r.id)}
              className={`rounded-[9px] px-3.5 py-1.5 text-[13.5px] transition-colors duration-150 ${
                range === r.id ? "bg-ink text-white" : "text-muted hover:text-ink"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      }
    />
  );

  if (!settings || !conversations) {
    return (
      <PageBody>
        {header}
        <p className="sr-only" role="status">Loading insights</p>
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-32" />)}
        </div>
        <Skeleton className="mt-6 h-64" />
      </PageBody>
    );
  }

  if (conversations.length === 0) {
    return (
      <PageBody>
        {header}
        <Card className="mt-8 px-8 py-14 text-center">
          <h2 className="text-[20px] font-semibold">No insights yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-muted">
            Record a conversation and your trends show up here. Or try the samples to see how it looks.
          </p>
          <Button variant="secondary" className="mt-5" onClick={() => addConversations(buildSamples())}>
            Try a sample
          </Button>
        </Card>
      </PageBody>
    );
  }

  const { priorities, crutchWords } = settings;
  const b = periodBounds(range, now);
  const cur = inRange(conversations, b.start, b.end);
  const prev = inRange(conversations, b.prevStart, b.prevEnd);
  const pl = prevLabel(range);
  const others = PRIORITIES.filter((p) => !priorities.includes(p));

  const chartDays = range === "month" ? 30 : 7;
  const perDay = crutchesPerDay(conversations, crutchWords, chartDays, now);
  const bars = perDay.map((d) => {
    const date = new Date(d.start);
    return {
      key: String(d.start),
      label:
        chartDays > 7
          ? date.toLocaleDateString(undefined, { month: "short", day: "numeric" })
          : date.toLocaleDateString(undefined, { weekday: "short" }),
      fullLabel: date.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }),
      value: d.total,
      note: d.conversations ? `${d.conversations} conversation${d.conversations === 1 ? "" : "s"}` : "nothing recorded",
    };
  });
  const crutchTotal = sum(totalCrutches(cur, crutchWords));
  // AI suggestions (from vague words only) when available; otherwise the local list.
  const newWords = ai?.newWords ?? wordsToTry(cur.length ? cur : conversations).map((w) => ({ ...w, meaning: "" }));

  return (
    <PageBody>
      {header}

      <p className="mt-6 text-[13px] text-muted" aria-live="polite">
        {cur.length} conversation{cur.length === 1 ? "" : "s"}{" "}
        {range === "today" ? "today" : range === "week" ? "in the last 7 days" : "in the last 30 days"}
      </p>

      <section aria-label="Your priorities" className={`mt-3 grid grid-cols-1 gap-4 ${priorities.length >= 3 ? "md:grid-cols-3" : priorities.length === 2 ? "md:grid-cols-2" : ""}`}>
        {priorities.map((p) => {
          const s = priorityStat(p, cur, crutchWords);
          const change = describeChange(s, priorityStat(p, prev, crutchWords), pl);
          return (
            <Card key={`${p}-${range}`} className="relative overflow-hidden p-5">
              <Shape priority={p} size={132} className="pointer-events-none absolute -right-8 -top-8 rotate-12 opacity-[0.16]" />
              <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
                <Shape priority={p} size={18} />
                {PRIORITY_INFO[p].label}
              </p>
              <p className="mt-3 text-[34px] font-semibold leading-none tracking-[-0.02em] tabular-nums">
                <CountUp value={s.display} />
              </p>
              <p className="mt-2 text-[13px] text-muted">
                {s.hits != null ? `stories ${s.label}` : s.label}
              </p>
              <p
                className={`mt-2 text-[13px] font-medium ${
                  change?.tone === "good" ? "text-accent" : change?.tone === "bad" ? "text-ink" : "text-muted"
                }`}
              >
                {change ? change.text : cur.length ? `Nothing to compare from ${pl}` : "Nothing recorded yet"}
              </p>
            </Card>
          );
        })}
      </section>

      <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_380px]">
        <Card className="p-5">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-[16px] font-semibold">Crutch words per day</h2>
            <p className="text-[13px] tabular-nums text-muted">
              {crutchTotal} {range === "today" ? "today" : range === "week" ? "this week" : "this month"}
            </p>
          </div>
          {!priorities.includes("fewer-crutch-words") && (
            <p className="mt-1 text-[13px] text-muted">For your information. Not one of your priorities.</p>
          )}
          <div className="mt-6">
            <BarChart bars={bars} unit="crutch words" />
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <h2 className="text-[16px] font-semibold">{newWords.length || 5} new words to try</h2>
            {newWords.length ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {newWords.map((w) => (
                  <li
                    key={w.word}
                    title={`${w.meaning ? `${w.meaning}. ` : ""}Instead of “${w.insteadOf}”`}
                    className="rounded-full bg-accent-tint px-3 py-1 text-[13.5px] text-accent"
                  >
                    {w.word}
                    <span className="sr-only">, instead of “{w.insteadOf}”</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[14px] text-muted">
                As you record, we&apos;ll suggest specific words for the vague ones you use.
              </p>
            )}
            {newWords[0] && (
              <p className="mt-3 text-[13px] text-muted">
                Based on words like “{newWords[0].insteadOf}” that you used.
              </p>
            )}
          </Card>
          <PatternCards compact />
        </div>
      </div>

      {others.length > 0 && cur.length > 0 && (
        <section aria-labelledby="neutral-title" className="mt-8">
          <h2 id="neutral-title" className="text-[13px] font-medium text-muted">
            Everything else, for your information
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
            {others.map((p) => {
              const s = priorityStat(p, cur, crutchWords);
              return (
                <li key={p} className="rounded-[12px] border border-border px-4 py-3">
                  <p className="text-[18px] font-semibold tabular-nums text-ink/80">{s.display}</p>
                  <p className="mt-0.5 text-[12.5px] leading-snug text-muted">
                    {s.hits != null ? `stories ${s.label}` : s.label}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </PageBody>
  );
}
