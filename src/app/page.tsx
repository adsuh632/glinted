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
import { Ring } from "@/components/Ring";
import { AiGlyph } from "@/components/AiGlyph";
import { ConversationMenu } from "@/components/conversation/ConversationMenu";

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Good evening";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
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
        <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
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
          <Link href="/welcome#demo" className="mt-2 text-[13px] text-muted underline-offset-4 hover:text-ink hover:underline">
            See how it works first
          </Link>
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
  // Fall back to everything recorded when this week is empty, so the card isn't blank.
  const wordsSource = thisWeek.length ? thisWeek : conversations;
  const most = topWords(wordsSource, thisWeek.length ? lastWeek : [], crutchWords, 6);
  const maxCount = Math.max(1, ...most.map((w) => w.count));
  // One plain sentence about the top word instead of counts and percentages.
  const lead = most[0];
  const wordsSentence = !lead
    ? ""
    : !thisWeek.length
      ? `“${lead.word}” comes up most in what you've recorded.`
      : !lead.prev
        ? `“${lead.word}” came up most this week. You didn't use it last week.`
        : lead.count > lead.prev
          ? `“${lead.word}” came up most this week, more than last week.`
          : lead.count < lead.prev
            ? `“${lead.word}” came up most this week, but less than last week.`
            : `“${lead.word}” came up most this week, about the same as last week.`;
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
        <Button variant="secondary" className="self-start lg:self-auto" onClick={() => openPaste()}>
          Paste a transcript
        </Button>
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
            <>
              <ul className="mt-5 flex flex-wrap items-center gap-2.5" aria-label="Your most-used words, biggest first">
                {most.map((w, i) => {
                  const t = w.count / maxCount; // 0..1
                  const size = 14 + Math.round(t * 14); // 14px to 28px
                  const before = !thisWeek.length ? "" : w.prev ? `, ${w.prev} last week` : ", new this week";
                  return (
                    <li
                      key={w.word}
                      title={`Said ${w.count} time${w.count === 1 ? "" : "s"}${before}`}
                      className="fade-in rounded-full font-medium leading-none"
                      style={{
                        fontSize: size,
                        padding: `${0.45 * size}px ${0.85 * size}px`,
                        background: w.crutch
                          ? `color-mix(in oklab, var(--color-iris-3) ${35 + t * 45}%, transparent)`
                          : `color-mix(in oklab, var(--color-iris-4) ${30 + t * 40}%, transparent)`,
                        animationDelay: `${i * 60}ms`,
                      }}
                    >
                      “{w.word}”
                      <span className="sr-only">
                        : said {w.count} time{w.count === 1 ? "" : "s"}
                        {before}
                        {w.crutch ? ", a crutch word" : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-5 text-[13.5px] text-muted">{wordsSentence}</p>
              <p className="mt-2 flex items-center gap-4 text-[12px] text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full" style={{ background: "var(--color-iris-3)" }} /> Crutch words
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full" style={{ background: "var(--color-iris-4)" }} /> Other words
                </span>
                <span>Bigger means more often</span>
              </p>
            </>
          )}
        </Card>

        {top && topStat && (
          <Card className="relative flex flex-col overflow-hidden p-5">
            <p className="flex items-center gap-2 text-[13px] font-medium">
              <span aria-hidden className="size-2.5 rounded-full bg-accent" />
              {PRIORITY_INFO[top].label}
            </p>
            <div className="mt-3 flex flex-1 items-center gap-5">
              {topStat.hits != null ? (
                <Ring value={topStat.value} from="var(--color-iris-1)" to="var(--color-accent)">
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
                <li key={c.id} className="flex items-center gap-1">
                  <Link
                    href={`/conversations/${c.id}`}
                    className="-ml-2 flex min-w-0 flex-1 items-center justify-between gap-4 rounded-[10px] px-2 py-3.5 transition-colors duration-150 hover:bg-black/[0.03]"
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
                  <ConversationMenu conversation={c} viewing={false} className="-mr-2" />
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="flex flex-col gap-4">
          {top && (
            <Card
              className="relative overflow-hidden p-5"
              style={{ background: "linear-gradient(150deg, color-mix(in oklab, var(--color-white) 85%, transparent) 45%, color-mix(in oklab, var(--color-iris-1) 30%, transparent))" }}
            >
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
          <section
            aria-labelledby="wotd"
            className="relative overflow-hidden rounded-card p-6 shadow-[var(--shadow-card)]"
            style={{
              background:
                "radial-gradient(circle at 85% 15%, color-mix(in oklab, var(--color-iris-3) 80%, transparent), transparent 55%), linear-gradient(140deg, var(--color-iris-1), var(--color-iris-2) 60%, var(--color-iris-4))",
            }}
          >
            <p id="wotd" className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#1d2a10]/70">
              Word of the day
            </p>
            <p className="mt-2 font-display text-[34px] leading-[1.05] text-[#141a0c]">{word.word}</p>
            <p className="mt-3 inline-flex rounded-full bg-white/60 px-3 py-1 text-[13px] text-[#2a3316]">
              Try it instead of “{word.insteadOf}”
            </p>
            {word.meaning && <p className="mt-2 text-[13.5px] leading-relaxed text-[#2a3316]/80">Use it when you mean {word.meaning}.</p>}
          </section>
        </div>
      </div>
    </PageBody>
  );
}
