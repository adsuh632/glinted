"use client";

import { useState } from "react";
import { PRIORITY_INFO } from "@/lib/priorities";
import { buildSamples } from "@/lib/sample-data";
import { addConversations, useConversations, useSettings } from "@/lib/storage";
import {
  crutchesPerDay,
  dailyCompare,
  describeChange,
  inRange,
  inWords,
  meets,
  periodBounds,
  prevLabel,
  priorityStat,
  wordsToTry,
  type DailyMetric,
  type Range,
} from "@/lib/stats";
import { PRIORITIES } from "@/lib/types";
import { useNow } from "@/lib/use-now";
import { usePatterns } from "@/lib/use-patterns";
import { AiGlyph } from "@/components/AiGlyph";
import { ConversationTable } from "@/components/insights/ConversationTable";
import { DotColumns, PaceGauge, SoftArea, StoryDots, TrendPill, paceWord } from "@/components/insights/viz";
import { PatternCards } from "@/components/insights/PatternCards";
import { Shape } from "@/components/Shape";
import { Button, Card, PageBody, PageHeader, Skeleton } from "@/components/ui";

const METRICS: { id: DailyMetric; label: string; long: string }[] = [
  { id: "crutch", label: "Crutch words", long: "Crutch words per day" },
  { id: "moments", label: "Moments", long: "Moments flagged per day, for your priorities" },
  { id: "wpm", label: "Speed", long: "Words per minute, per day" },
];

const RANGES: { id: Range; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

export default function InsightsPage() {
  const settings = useSettings();
  const conversations = useConversations();
  const [range, setRange] = useState<Range>("week");
  const [metric, setMetric] = useState<DailyMetric>("crutch");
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
                range === r.id ? "bg-ink text-on-ink" : "text-muted hover:text-ink"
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
  const daily = dailyCompare(conversations, metric, chartDays, crutchWords, priorities, now);
  const points = daily.map((d) => {
    const date = new Date(d.start);
    return {
      label:
        chartDays > 7
          ? date.toLocaleDateString(undefined, { month: "short", day: "numeric" })
          : date.toLocaleDateString(undefined, { weekday: "short" }),
      fullLabel: date.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }),
      cur: d.cur,
      prev: d.prev,
    };
  });
  const metricTotal = (k: "cur" | "prev") =>
    metric === "wpm"
      ? (() => {
          const v = daily.map((d) => d[k]).filter((x): x is number => x != null);
          return v.length ? Math.round(v.reduce((a2, b2) => a2 + b2, 0) / v.length) : null;
        })()
      : daily.reduce((acc, d) => acc + (d[k] ?? 0), 0);
  const curTotal = metricTotal("cur");
  const todayVal = daily[daily.length - 1]?.cur ?? null;
  const prevTotal = metricTotal("prev");
  const curName = chartDays === 7 ? "This week" : "Last 30 days";
  const prevName = chartDays === 7 ? "Last week" : "The 30 days before";
  const rows = (cur.length ? cur : conversations).slice(0, 8);
  // AI suggestions (from vague words only) when available; otherwise the local list.
  const newWords = ai?.newWords ?? wordsToTry(cur.length ? cur : conversations).map((w) => ({ ...w, meaning: "" }));

  const periodWord = range === "today" ? "vs yesterday" : range === "week" ? "vs last week" : "vs last month";
  const byDate = [...cur].sort((x, y) => x.createdAt - y.createdAt);
  const dayCount = range === "month" ? 30 : 7;
  const fmtDay = (t: number) =>
    dayCount > 7
      ? new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" })
      : new Date(t).toLocaleDateString(undefined, { weekday: "short" });

  /** Each priority gets the picture that fits its kind of data. */
  function PriorityViz({ p }: { p: (typeof priorities)[number] }) {
    const st = priorityStat(p, cur, crutchWords);
    if (st.hits != null) {
      // Yes/no per story: say it in words, then one dot per story.
      return (
        <div className="mt-auto pt-5">
          <p className="text-[26px] font-semibold leading-tight tracking-[-0.01em]">{inWords(st.hits, st.of ?? 0)}</p>
          <p className="mt-1 mb-3 text-[13px] text-muted">
            {st.of ? `Across ${st.of} ${st.of === 1 ? "story" : "stories"}. Each dot is one; filled means you did.` : "Each dot will be one story."}
          </p>
          <StoryDots items={byDate.map((c) => ({ id: c.id, title: c.title, hit: !!meets(p, c) }))} />
        </div>
      );
    }
    if (p === "pace") {
      return (
        <div className="mt-auto pt-5">
          <p className="text-[26px] font-semibold leading-tight tracking-[-0.01em]">{paceWord(st.value)}</p>
          <p className="mt-1 mb-4 text-[13px] text-muted">
            {st.value == null ? "Record to see your pace" : `About ${st.value} words a minute. There's no right speed.`}
          </p>
          <PaceGauge wpm={st.value} />
        </div>
      );
    }
    if (p === "fewer-crutch-words") {
      const perDay = crutchesPerDay(conversations!, crutchWords, dayCount, now);
      const prevDay = crutchesPerDay(conversations!, crutchWords, dayCount * 2, now).slice(0, dayCount);
      return (
        <div className="mt-auto flex items-end justify-between gap-4 pt-5">
          <div>
            <p className="text-[34px] font-semibold leading-none tabular-nums">{st.display}</p>
            <p className="mt-1.5 text-[13px] text-muted">crutch words a minute</p>
          </div>
          <div className="w-[120px]">
            <DotColumns
              compact
              rows={6}
              unit="Crutch words per day"
              days={perDay.map((d, i) => ({ label: fmtDay(d.start), full: fmtDay(d.start), cur: d.total, prev: prevDay[i]?.total ?? null }))}
            />
          </div>
        </div>
      );
    }
    // Wider vocabulary: a big number on a soft wash of the trend.
    const series = byDate.map((c) => c.metrics.uniqueRatio * 100);
    return (
      <>
        <SoftArea values={series} className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] w-full" />
        <div className="relative mt-auto pb-10 pt-5">
          <p className="text-[34px] font-semibold leading-none tabular-nums">{st.display}</p>
          <p className="mt-1.5 text-[13px] text-muted">of your words were different words</p>
        </div>
      </>
    );
  }

  return (
    <PageBody>
      {header}

      <p className="mt-6 text-[13px] text-muted" aria-live="polite">
        {cur.length} conversation{cur.length === 1 ? "" : "s"}{" "}
        {range === "today" ? "today" : range === "week" ? "in the last 7 days" : "in the last 30 days"}
      </p>

      <section
        aria-label="Your priorities"
        className={`mt-3 grid grid-cols-1 gap-4 ${priorities.length >= 3 ? "md:grid-cols-3" : priorities.length === 2 ? "md:grid-cols-2" : ""}`}
      >
        {priorities.map((p) => {
          const st = priorityStat(p, cur, crutchWords);
          const change = describeChange(st, priorityStat(p, prev, crutchWords), pl);
          return (
            <Card key={`${p}-${range}`} className="relative flex min-h-[200px] flex-col overflow-hidden p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="flex items-center gap-2 text-[13.5px] font-semibold">
                  <Shape priority={p} size={16} />
                  {PRIORITY_INFO[p].label}
                </p>
                <TrendPill change={change} period={periodWord} />
              </div>
              <PriorityViz p={p} />
              {!change && (
                <p className="mt-2 text-[12px] text-muted">
                  {cur.length ? `Nothing to compare from ${pl} yet` : "Nothing recorded in this period"}
                </p>
              )}
            </Card>
          );
        })}
      </section>

      <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_360px]">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-[16px] font-semibold">
                <AiGlyph kind="cube" size={18} />
                {curName} vs {prevName.toLowerCase()}
              </h2>
              <p className="mt-1 text-[13px] text-muted">
                {METRICS.find((m) => m.id === metric)!.long}
                {metric === "crutch" && !priorities.includes("fewer-crutch-words") && " · for your information"}
                {metric === "wpm" && !priorities.includes("pace") && " · for your information"}
              </p>
            </div>
            <div role="radiogroup" aria-label="What to compare" className="flex rounded-full border border-border bg-white/70 p-1">
              {METRICS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={metric === m.id}
                  onClick={() => setMetric(m.id)}
                  className={`rounded-full px-3 py-1 text-[12.5px] transition-colors duration-150 ${
                    metric === m.id ? "bg-ink text-on-ink" : "text-muted hover:text-ink"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-2">
            <p className="text-[44px] font-semibold leading-none tracking-[-0.02em] tabular-nums">{curTotal ?? "—"}</p>
            <div className="pb-1 text-[13px] text-muted">
              <p>{metric === "wpm" ? "words a minute on average" : `${METRICS.find((m) => m.id === metric)!.label.toLowerCase()} in total`}</p>
              <p>
                {prevName}: <span className="tabular-nums">{prevTotal ?? "—"}</span>
                {todayVal != null && todayVal !== 0 && metric !== "wpm" && <span className="ml-2 font-medium text-ink">+{todayVal} today</span>}
              </p>
            </div>
          </div>
          <div className="mt-6">
            <DotColumns
              rows={chartDays > 7 ? 6 : 9}
              compact={chartDays > 7}
              unit={METRICS.find((m) => m.id === metric)!.long}
              days={points.map((pt, i) => ({ label: pt.label, full: pt.fullLabel, cur: pt.cur, prev: pt.prev, today: i === points.length - 1 }))}
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-[12px] text-muted">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-accent" /> {curName}</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full border border-accent/40" /> {prevName}</span>
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <h2 className="text-[16px] font-semibold">{newWords.length || 5} new words to try</h2>
            {newWords.length ? (
              <ul className="mt-3 flex flex-col gap-2">
                {newWords.map((w) => (
                  <li key={w.word} className="flex items-baseline justify-between gap-3 rounded-[12px] bg-accent-tint px-3 py-2">
                    <span className="text-[14px] font-medium text-accent">{w.word}</span>
                    <span className="truncate text-[12.5px] text-muted">instead of “{w.insteadOf}”</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[14px] text-muted">
                As you record, we&apos;ll suggest specific words for the vague ones you use.
              </p>
            )}
          </Card>
          <PatternCards compact />
        </div>
      </div>

      <Card className="mt-6 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[16px] font-semibold">Conversation by conversation</h2>
          <p className="text-[13px] text-muted">{cur.length ? "In this period" : "Your most recent"} · your priorities first</p>
        </div>
        <ConversationTable rows={rows} priorities={priorities} crutchWords={crutchWords} />
      </Card>

      {others.length > 0 && cur.length > 0 && (
        <section aria-labelledby="neutral-title" className="mt-8">
          <h2 id="neutral-title" className="text-[13px] font-medium text-muted">
            Everything else, for your information
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
            {others.map((p) => {
              const s = priorityStat(p, cur, crutchWords);
              return (
                <li key={p} className="glass flex items-start gap-3 rounded-[16px] border border-white/80 px-4 py-3.5">
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px] bg-black/[0.04]">
                    <Shape priority={p} size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12px] text-muted">{PRIORITY_INFO[p].label}</p>
                    <p className="mt-0.5 text-[15px] font-semibold text-ink/85">
                      {s.hits != null ? inWords(s.hits, s.of ?? 0) : p === "pace" ? paceWord(s.value) : s.display}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </PageBody>
  );
}
