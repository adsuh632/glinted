"use client";

import Link from "next/link";
import { momentsLabel, visibleFlags } from "@/lib/flags";
import { formatDay, formatDuration } from "@/lib/metrics";
import { PRIORITY_INFO } from "@/lib/priorities";
import { buildSamples } from "@/lib/sample-data";
import { addConversations, useConversations, useSettings } from "@/lib/storage";
import { describeChange, inRange, periodBounds, priorityStat, topWords, wordOfTheDay } from "@/lib/stats";
import { Button, Card, Chip, Label, Orb, PageBody, PageHeader, Skeleton } from "@/components/ui";
import { CountUp } from "@/components/CountUp";
import { PendingRow } from "@/components/PendingRow";
import { useNow } from "@/lib/use-now";
import { usePatterns } from "@/lib/use-patterns";
import { useRecorder } from "@/components/recorder/RecorderProvider";
import { PRIORITY_STYLE, Shape, tintBg } from "@/components/Shape";
import { Ring } from "@/components/Ring";
import { AiGlyph } from "@/components/AiGlyph";
import { AskCard } from "@/components/chat/AskCard";

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Good evening";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

/** A big number in the page header, like the moodboard's "Tasks done 2,543". */
function HeaderStat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="text-[12.5px] text-muted">{label}</p>
      <p className="mt-0.5 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums">
        <CountUp value={value} />
      </p>
    </div>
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
  const lastWeek = inRange(conversations, week.prevStart, week.prevEnd);

  const top = priorities[0];
  const topStat = top ? priorityStat(top, thisWeek, crutchWords) : null;
  const topChange = top && topStat ? describeChange(topStat, priorityStat(top, lastWeek, crutchWords), "last week") : null;
  const word = wordOfTheDay(conversations, now);
  const n = thisWeek.length;
  const minutes = Math.round(thisWeek.reduce((a, c) => a + c.durationSec, 0) / 60);
  const momentsThisWeek = thisWeek.reduce((a, c) => a + visibleFlags(c, priorities).length, 0);
  // Fall back to everything recorded when this week is empty, so the card isn't blank.
  const wordsSource = thisWeek.length ? thisWeek : conversations;
  const most = topWords(wordsSource, thisWeek.length ? lastWeek : [], crutchWords, 6);
  const maxCount = Math.max(1, ...most.map((w) => w.count));
  const firstName = settings.name.trim().split(/\s+/)[0];

  return (
    <PageBody>
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-center gap-4">
          <Orb size={48} />
          <div>
            <h1 className="font-display text-[28px] leading-[1.1] md:text-[34px]">
              {greeting()}
              {firstName ? `, ${firstName}` : ""}
            </h1>
            <p className="mt-1.5 text-[14px] text-muted">
              {n === 0 ? "Nothing recorded this week yet." : "Here’s how you’ve been talking this week."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-6 sm:gap-8">
          <HeaderStat value={`${n}`} label={`conversation${n === 1 ? "" : "s"} this week`} />
          <HeaderStat value={`${minutes}`} label="minutes talked" />
          <HeaderStat value={`${momentsThisWeek}`} label="moments to look at" />
          <Button variant="secondary" onClick={() => openPaste()}>
            Paste a transcript
          </Button>
        </div>
      </header>

      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-[16px] font-semibold">Words you said most</h2>
            <p className="text-[13px] text-muted">{thisWeek.length ? "This week vs last week" : "Everything you’ve recorded"}</p>
          </div>
          {most.length === 0 ? (
            <p className="mt-4 text-[14px] text-muted">Record a little more and your most-used words show up here.</p>
          ) : (
            <ul className="mt-4 flex flex-col gap-2.5">
              {most.map((w, i) => {
                const delta = thisWeek.length && w.prev ? Math.round(((w.count - w.prev) / w.prev) * 100) : null;
                return (
                  <li key={w.word} className="grid grid-cols-[22px_1fr_auto] items-center gap-3 sm:grid-cols-[22px_minmax(90px,150px)_1fr_auto]">
                    <span className="text-[12px] tabular-nums text-muted">{String(i + 1).padStart(2, "0")}</span>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-[15px] font-medium">“{w.word}”</span>
                      {w.crutch && (
                        <span className="hidden rounded-full bg-black/[0.05] px-1.5 py-px text-[10.5px] font-medium uppercase tracking-wide text-muted sm:inline">crutch</span>
                      )}
                    </span>
                    <span className="hidden h-2.5 overflow-hidden rounded-full bg-black/[0.05] sm:block" aria-hidden>
                      <span
                        className="bar-grow-x block h-full rounded-full"
                        style={{
                          width: `${(w.count / maxCount) * 100}%`,
                          background: w.crutch
                            ? "linear-gradient(90deg, var(--color-iris-1), var(--color-iris-3))"
                            : "linear-gradient(90deg, var(--color-iris-4), var(--color-iris-2))",
                          animationDelay: `${i * 60}ms`,
                        }}
                      />
                    </span>
                    <span className="flex min-w-[92px] items-baseline justify-end gap-2 text-right">
                      <span className="text-[15px] font-semibold tabular-nums">{w.count}×</span>
                      {delta != null && delta !== 0 && (
                        <span className={`text-[12px] tabular-nums ${w.crutch ? (delta < 0 ? "text-accent" : "text-muted") : "text-muted"}`}>
                          {delta > 0 ? "↑" : "↓"} {Math.abs(delta)}%
                        </span>
                      )}
                      {thisWeek.length > 0 && !w.prev && <span className="text-[12px] text-muted">new</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {top && topStat && (
          <Card className="relative flex flex-col overflow-hidden p-5">
            <Shape priority={top} size={110} className="pointer-events-none absolute -right-8 -top-8 rotate-12 opacity-[0.18]" />
            <p className="flex items-center gap-2 text-[13px] font-medium">
              <Shape priority={top} size={16} />
              {PRIORITY_INFO[top].label}
            </p>
            <div className="mt-3 flex flex-1 items-center gap-5">
              {topStat.hits != null ? (
                <Ring value={topStat.value} from={PRIORITY_STYLE[top].from} to={PRIORITY_STYLE[top].to}>
                  <span>
                    <span className="block text-[26px] font-semibold leading-none tabular-nums">
                      {topStat.value == null ? "—" : `${Math.round(topStat.value * 100)}%`}
                    </span>
                    <span className="mt-1 block text-[11.5px] text-muted">this week</span>
                  </span>
                </Ring>
              ) : (
                <p className="text-[40px] font-semibold leading-none tabular-nums"><CountUp value={topStat.display} /></p>
              )}
              <div className="min-w-0">
                <p className="text-[14px] leading-snug">
                  {topStat.hits != null ? (
                    <><span className="font-semibold">{topStat.display}</span> stories {topStat.label}</>
                  ) : (
                    topStat.label
                  )}
                </p>
                <p className={`mt-1.5 text-[13px] ${topChange?.tone === "good" ? "font-medium text-accent" : "text-muted"}`}>
                  {topChange?.text ?? "Nothing to compare from last week"}
                </p>
              </div>
            </div>
          </Card>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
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
                    className="-mx-2 flex items-center justify-between gap-4 rounded-[10px] px-2 py-3.5 transition-colors duration-150 hover:bg-black/[0.03]"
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
              style={{ background: `linear-gradient(150deg, color-mix(in oklab, var(--color-white) 85%, transparent) 45%, ${tintBg(top, 24)})` }}
            >
              <Shape priority={top} size={96} className="pointer-events-none absolute -right-5 -top-5 rotate-12 opacity-70" />
              <Label className="flex items-center gap-1.5">
                {ai && <AiGlyph kind="flower" size={16} />}
                This week&apos;s focus
              </Label>
              <p className="mt-1.5 text-[20px] font-semibold leading-snug">
                {ai?.weeklyFocus.title ?? PRIORITY_INFO[top].label}
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                {ai?.weeklyFocus.tip ?? PRIORITY_INFO[top].tip}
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
          <AskCard />
        </div>
      </div>
    </PageBody>
  );
}
