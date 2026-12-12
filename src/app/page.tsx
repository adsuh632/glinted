"use client";

import Link from "next/link";
import { momentsLabel, visibleFlags } from "@/lib/flags";
import { formatDay, formatDuration } from "@/lib/metrics";
import { PRIORITY_INFO } from "@/lib/priorities";
import { buildSamples } from "@/lib/sample-data";
import { addConversations, useConversations, useSettings } from "@/lib/storage";
import {
  inRange,
  periodBounds,
  priorityStat,
  startOfDay,
  totalCrutches,
  wordOfTheDay,
} from "@/lib/stats";
import { Button, Card, Chip, Label, Orb, PageBody, PageHeader, Skeleton } from "@/components/ui";
import { CountUp } from "@/components/CountUp";
import { PendingRow } from "@/components/PendingRow";
import { useNow } from "@/lib/use-now";
import { usePatterns } from "@/lib/use-patterns";
import { useRecorder } from "@/components/recorder/RecorderProvider";
import { PRIORITY_STYLE, Shape } from "@/components/Shape";
import type { Priority } from "@/lib/types";

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Good evening";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function StatCard({ value, label, priority }: { value: string; label: string; priority?: Priority }) {
  return (
    <Card className="relative overflow-hidden p-5">
      {priority && (
        <Shape priority={priority} size={120} className="pointer-events-none absolute -bottom-10 -right-6 -rotate-12 opacity-[0.22]" />
      )}
      <p className="text-[34px] font-semibold leading-none tracking-[-0.02em] tabular-nums">
        <CountUp value={value} />
      </p>
      <p className="mt-2.5 text-[13px] text-muted">{label}</p>
    </Card>
  );
}

export default function HomePage() {
  const settings = useSettings();
  const conversations = useConversations();
  const { start, openPaste, supported } = useRecorder();
  const now = useNow();
  const { ai } = usePatterns();

  if (!settings || !conversations) {
    return (
      <PageBody>
        <Skeleton className="h-9 w-56" />
        <Skeleton className="mt-3 h-4 w-72" />
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </PageBody>
    );
  }

  if (conversations.length === 0) {
    return (
      <PageBody>
        <PageHeader title={greeting()} subtitle="Nothing recorded yet." />
        <Card className="mt-8 flex flex-col items-center px-8 py-16 text-center">
          <Orb size={88} />
          <h2 className="mt-7 font-display text-[24px] leading-tight">Record your first conversation</h2>
          <p className="mt-2 max-w-sm text-muted">
            Click the pill at the bottom of the screen, or hold Space, and talk like you normally
            would. Or look around with a sample first.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={start}>{supported === false ? "Paste a transcript" : "Start recording"}</Button>
            <Button variant="secondary" onClick={() => addConversations(buildSamples())}>
              Try a sample
            </Button>
          </div>
          {supported !== false && (
            <button
              type="button"
              onClick={() => openPaste()}
              className="mt-4 text-[13px] text-muted underline-offset-4 hover:text-ink hover:underline"
            >
              Or paste a transcript
            </button>
          )}
        </Card>
      </PageBody>
    );
  }

  const { crutchWords, priorities } = settings;
  const week = periodBounds("week", now);
  const thisWeek = inRange(conversations, week.start, week.end);
  const today = inRange(conversations, startOfDay(now), now + 1);

  // Show today's counts for the two crutch words you use most this week.
  const weekCounts = totalCrutches(thisWeek, crutchWords);
  const todayCounts = totalCrutches(today, crutchWords);
  const topWords = [...crutchWords]
    .sort((a, b) => (weekCounts[b] ?? 0) - (weekCounts[a] ?? 0))
    .slice(0, 2);

  const top = priorities[0];
  const topStat = top ? priorityStat(top, thisWeek, crutchWords) : null;
  const word = wordOfTheDay(conversations, now);
  const n = thisWeek.length;

  return (
    <PageBody>
      <div className="mb-2"><Orb size={44} /></div>
      <PageHeader
        title={greeting()}
        subtitle={
          n === 0
            ? "Nothing recorded this week yet."
            : `You recorded ${n} conversation${n === 1 ? "" : "s"} this week.`
        }
        right={
          <Button variant="secondary" onClick={() => openPaste()}>
            Paste a transcript
          </Button>
        }
      />

      <section aria-label="Today" className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {topWords.map((w) => (
          <StatCard key={w} value={`${todayCounts[w] ?? 0}`} label={`“${w}” today`} />
        ))}
        {topStat && (
          <StatCard
            value={topStat.display}
            label={top === "fewer-crutch-words" || top === "wider-vocabulary" || top === "pace"
              ? `${topStat.label} this week`
              : `stories ${topStat.label} this week`}
            priority={top}
          />
        )}
      </section>

      <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_360px]">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold">Recent conversations</h2>
            <Link href="/conversations" className="text-[13px] text-muted hover:text-ink">
              See all
            </Link>
          </div>
          <ul className="mt-2 divide-y divide-border">
            <PendingRow />
            {conversations.slice(0, 5).map((c) => {
              const m = visibleFlags(c, priorities).length;
              return (
                <li key={c.id}>
                  <Link
                    href={`/conversations/${c.id}`}
                    className="-mx-2 flex items-center justify-between gap-4 rounded-[10px] px-2 py-3.5 transition-colors duration-150 hover:bg-bg"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-medium">{c.title}</span>
                      <span className="text-[13px] text-muted">
                        {formatDay(c.createdAt)} · {formatDuration(c.durationSec)}
                        {c.isSample && " · Sample"}
                      </span>
                    </span>
                    {c.analysisError ? (
                      <Chip tone="neutral">Not analyzed</Chip>
                    ) : (
                      <Chip tone={m ? "accent" : "neutral"}>{momentsLabel(m)}</Chip>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="flex flex-col gap-4">
          {top && (
            <Card
              className="relative overflow-hidden p-5"
              style={{ background: `linear-gradient(150deg, rgb(255 255 255 / 0.85) 45%, ${PRIORITY_STYLE[top].tint})` }}
            >
              <Shape priority={top} size={96} className="pointer-events-none absolute -right-5 -top-5 rotate-12 opacity-70" />
              <Label>This week&apos;s focus</Label>
              <p className="mt-1.5 text-[20px] font-semibold leading-snug">
                {ai?.weeklyFocus.title ?? PRIORITY_INFO[top].label}
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                {ai?.weeklyFocus.tip ?? PRIORITY_INFO[top].tip}{" "}
                {topStat?.hits != null && topStat.of
                  ? `${topStat.hits} of ${topStat.of} stories so far.`
                  : ""}
              </p>
            </Card>
          )}
          <Card className="p-5">
            <Label>Word of the day</Label>
            <p className="mt-1.5 text-[20px] font-semibold leading-snug">{word.word}</p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Instead of “{word.insteadOf}”{word.meaning ? `, when you mean ${word.meaning}.` : "."}
            </p>
          </Card>
        </div>
      </div>
    </PageBody>
  );
}
