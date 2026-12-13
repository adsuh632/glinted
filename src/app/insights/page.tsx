"use client";

import { useState } from "react";
import { PRIORITY_INFO } from "@/lib/priorities";
import { buildSamples } from "@/lib/sample-data";
import { addConversations, useConversations, useSettings } from "@/lib/storage";
import {
  dailyCompare,
  describeChange,
  pctChange,
  periodPhrase,
  wordCards,
  wordDaily,
  inRange,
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
import { BarChart } from "@/components/BarChart";
import { PairedBars } from "@/components/insights/PairedBars";
import { ConversationTable } from "@/components/insights/ConversationTable";
import { CountUp } from "@/components/CountUp";
import { PatternCards } from "@/components/insights/PatternCards";
import { PRIORITY_STYLE, Shape } from "@/components/Shape";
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
  const unitShort = metric === "crutch" ? "crutch words" : metric === "moments" ? "moments" : "words per minute";
  const bars = daily.map((d) => {
    const date = new Date(d.start);
    const day = date.toLocaleDateString(undefined, { weekday: "short" });
    const diff = d.cur != null && d.prev != null ? d.cur - d.prev : null;
    return {
      key: String(d.start),
      label: chartDays > 7 ? date.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : day,
      fullLabel: date.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }),
      value: d.cur ?? 0,
      note:
        d.cur == null
          ? "nothing recorded"
          : diff == null || d.prev == null
            ? undefined
            : diff === 0
              ? `same as ${chartDays > 7 ? "30 days before" : `last ${day}`}`
              : `${Math.abs(diff)} ${diff > 0 ? "more" : "fewer"} than ${chartDays > 7 ? "30 days before" : `last ${day}`}`,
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
  const prevTotal = metricTotal("prev");
  const curName = chartDays === 7 ? "This week" : "Last 30 days";
  const prevName = chartDays === 7 ? "Last week" : "The 30 days before";
  const totalPct = pctChange(curTotal, prevTotal);
  const periodWord = chartDays === 7 ? "this week" : "in the last 30 days";
  const prevWord = chartDays === 7 ? "last week" : "the 30 days before";
  const dailyLine =
    curTotal == null
      ? `Nothing recorded ${periodWord} yet.`
      : metric === "wpm"
        ? `You averaged ${curTotal} words per minute ${periodWord}${totalPct ? `, ${Math.abs(totalPct)}% ${totalPct > 0 ? "faster" : "slower"} than ${prevWord}` : ""}.`
        : `You had ${curTotal} ${unitShort} ${periodWord}${
            totalPct ? `, ${Math.abs(totalPct)}% ${totalPct > 0 ? "more" : "fewer"} than ${prevWord}` : prevTotal === curTotal ? `, the same as ${prevWord}` : ""
          }.`;

  // This week vs last week, day by day, for the crutch word you say most.
  const topWord = wordCards(conversations, crutchWords, 1, now)[0]?.word;
  const pairs = topWord
    ? wordDaily(conversations, topWord, 7, now).map((d, i, all) => {
        const date = new Date(d.start);
        return {
          key: String(d.start),
          label: i === all.length - 1 ? "Today" : date.toLocaleDateString(undefined, { weekday: "short" }),
          fullLabel: date.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }),
          cur: d.cur,
          prev: d.prev,
        };
      })
    : [];
  const wordNow = pairs.reduce((a, p) => a + p.cur, 0);
  const wordBefore = pairs.reduce((a, p) => a + p.prev, 0);
  const wordPct = pctChange(wordNow, wordBefore);
  const wordLine = !topWord
    ? ""
    : wordPct == null
      ? `You said “${topWord}” ${wordNow} time${wordNow === 1 ? "" : "s"} this week${wordBefore === 0 && wordNow > 0 ? ", and not at all last week" : ""}.`
      : wordPct === 0
        ? `You said “${topWord}” as often as last week (${wordNow} times).`
        : `You said “${topWord}” ${Math.abs(wordPct)}% ${wordPct < 0 ? "less" : "more"} than last week (${wordNow} times vs ${wordBefore}).`;
  const rows = (cur.length ? cur : conversations).slice(0, 8);
  // AI suggestions (from vague words only) when available; otherwise the local list.
  const newWords = ai?.newWords ?? wordsToTry(cur.length ? cur : conversations).map((w) => ({ ...w, meaning: "" }));

  return (
    <PageBody>
      {header}

      <p className="mt-6 text-[13px] text-muted" aria-live="polite">
        {cur.length} conversation{cur.length === 1 ? "" : "s"}{" "}
        {range === "today" ? "today" : range === "week" ? "in the last 7 days" : "in the last 30 days"}
      </p>

      <section
        aria-label="Your priorities"
        className={`glass mt-3 grid grid-cols-1 overflow-hidden rounded-card border border-white/80 shadow-[var(--shadow-card)] max-md:divide-y md:divide-x divide-border ${priorities.length >= 3 ? "md:grid-cols-3" : priorities.length === 2 ? "md:grid-cols-2" : ""}`}
      >
        {priorities.map((p, i) => {
          const st = priorityStat(p, cur, crutchWords);
          const before = priorityStat(p, prev, crutchWords);
          const change = describeChange(st, before, pl);
          const pct = pctChange(st.value, before.value);
          const ps = PRIORITY_STYLE[p];
          return (
            <div key={`${p}-${range}`} className="relative overflow-hidden p-5 md:p-6">
              <Shape priority={p} size={132} className="pointer-events-none absolute -right-8 -top-8 rotate-12 opacity-[0.14]" />
              <p
                className="text-[30px] font-semibold leading-none tracking-[-0.02em] tabular-nums"
                style={{ background: `linear-gradient(135deg, ${ps.from}, ${ps.to})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}
              >
                {String(i + 1).padStart(2, "0")}
              </p>
              <p className="mt-3 flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                <Shape priority={p} size={14} />
                {PRIORITY_INFO[p].label}
              </p>
              <p className="mt-2 text-[34px] font-semibold leading-none tracking-[-0.02em] tabular-nums">
                <CountUp value={st.display} />
              </p>
              <p className="mt-2 text-[13px] text-muted">
                {st.hits != null ? `stories ${st.label}` : st.label} {periodPhrase(range)}
              </p>
              <p
                className={`mt-2 text-[13px] font-medium tabular-nums ${
                  change?.tone === "good" ? "text-good" : change?.tone === "bad" ? "text-bad" : "text-muted"
                }`}
              >
                {pct != null && pct !== 0 ? (
                  <>
                    {pct > 0 ? "↑" : "↓"} {Math.abs(pct)}%<span className="font-normal text-muted"> vs {pl}</span>
                  </>
                ) : change ? (
                  change.text
                ) : cur.length ? (
                  `Nothing to compare from ${pl}`
                ) : (
                  "Nothing recorded yet"
                )}
              </p>
            </div>
          );
        })}
      </section>

      <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_360px]">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold">Day by day</h2>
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
          <div className="mt-4 flex flex-wrap gap-8">
            <div>
              <p className="text-[12.5px] text-muted">{curName}</p>
              <p className="text-[26px] font-semibold tabular-nums">{curTotal ?? "—"}</p>
            </div>
            <div>
              <p className="text-[12.5px] text-muted">{prevName}</p>
              <p className="text-[26px] font-semibold tabular-nums text-muted">{prevTotal ?? "—"}</p>
            </div>
          </div>
          <div className="mt-6">
            <BarChart bars={bars} unit={unitShort} highlight={bars[bars.length - 1]?.key} />
          </div>
          <p className="mt-3 text-[14px]">{dailyLine}</p>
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

      {topWord && (
        <Card id="words" className="mt-6 scroll-mt-6 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[16px] font-semibold">
              This week vs last week: <span className="text-accent">“{topWord}”</span>
            </h2>
            <p className="text-[13px] text-muted">The crutch word you say most{priorities.includes("fewer-crutch-words") ? "" : " · for your information"}</p>
          </div>
          <div className="mt-6">
            <PairedBars pairs={pairs} unit={`Times you said “${topWord}”`} />
          </div>
          <p className="mt-3 text-[14px]">{wordLine}</p>
        </Card>
      )}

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
