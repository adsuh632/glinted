"use client";

import { APPROACH_LABEL, PRIORITY_INFO } from "@/lib/priorities";
import { MIN_CONVERSATIONS, preferenceSummary } from "@/lib/patterns";
import { buildSamples } from "@/lib/sample-data";
import { addConversations, useConversations, useSettings } from "@/lib/storage";
import { describeChange, inRange, priorityStat, startOfDay, sum, totalCrutches } from "@/lib/stats";
import type { Conversation } from "@/lib/types";
import { useNow } from "@/lib/use-now";
import { Button, Card, PageBody, PageHeader, Skeleton } from "@/components/ui";
import { AiGlyph } from "@/components/AiGlyph";
import { PRIORITY_STYLE, Shape, tintBg } from "@/components/Shape";
import { usePatterns } from "@/lib/use-patterns";
import { AdmireSection } from "@/components/profile/AdmireSection";

const WEEK = 7 * 86_400_000;

export default function ProfilePage() {
  const conversations = useConversations();
  const settings = useSettings();
  const now = useNow();

  if (!conversations || !settings) {
    return (
      <PageBody className="max-w-[960px]">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="mt-8 h-48" />
        <Skeleton className="mt-4 h-40" />
      </PageBody>
    );
  }

  const n = conversations.length;
  const header = (
    <PageHeader
      title="Speaking profile"
      subtitle={`How you talk, learned from ${n} conversation${n === 1 ? "" : "s"}. Saved only on this device.`}
    />
  );

  if (n < MIN_CONVERSATIONS) {
    return (
      <PageBody className="max-w-[960px]">
        {header}
        <Card className="mt-8 px-8 py-14 text-center">
          <h2 className="text-[20px] font-semibold">Record {MIN_CONVERSATIONS} conversations to see patterns</h2>
          <p className="mx-auto mt-2 max-w-md text-muted">
            One conversation is a moment. Three start to show how you usually talk: your habits, the rewrite styles
            you like, and how your priorities are trending.
          </p>
          <div className="mx-auto mt-6 flex max-w-[200px] gap-1.5" aria-label={`${n} of ${MIN_CONVERSATIONS} recorded`}>
            {Array.from({ length: MIN_CONVERSATIONS }, (_, i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i < n ? "bg-accent" : "bg-black/[0.07]"}`} />
            ))}
          </div>
          <p className="mt-2 text-[13px] text-muted">{n} of {MIN_CONVERSATIONS}</p>
          {!conversations.some((c) => c.isSample) && (
            <Button variant="secondary" className="mt-6" onClick={() => addConversations(buildSamples())}>
              See it with samples
            </Button>
          )}
        </Card>
      </PageBody>
    );
  }

  const { priorities, crutchWords } = settings;
  const pref = preferenceSummary(conversations);

  // Last 4 weeks for each priority, oldest first.
  const today = startOfDay(now) + 86_400_000;
  const weeks = [3, 2, 1, 0].map((w) => inRange(conversations, today - (w + 1) * WEEK, today - w * WEEK));

  const avg = (f: (c: Conversation) => number) =>
    conversations.reduce((a, c) => a + f(c), 0) / conversations.length;
  const crutch = totalCrutches(conversations, crutchWords);
  const topCrutch = Object.entries(crutch).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const feelings = Array.from(new Set(conversations.flatMap((c) => c.metrics.feelingWords)));

  const facts: { label: string; value: string }[] = [
    { label: "Words per minute", value: `${Math.round(avg((c) => c.metrics.wpm))}` },
    { label: "Time to your point", value: `${Math.round(avg((c) => c.metrics.timeToPointSec))}s` },
    { label: "Different words", value: `${Math.round(avg((c) => c.metrics.uniqueRatio) * 100)}%` },
    { label: "Crutch words", value: `${sum(crutch)}` },
  ];

  return (
    <PageBody className="max-w-[1080px]">
      {header}

      <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          <section aria-labelledby="habits">
            <h2 id="habits" className="text-[16px] font-semibold">Your habits</h2>
            <p className="mt-1 text-[13px] leading-[20px] text-muted lg:h-10">
              What shows up in at least 3 of your last 5 conversations. Your priorities come first.
            </p>
            <Card className="mt-3 p-1">
              <HabitList />
            </Card>
          </section>

          <section aria-labelledby="trends">
            <h2 id="trends" className="text-[16px] font-semibold">Your priorities</h2>
            <p className="mt-1 text-[13px] text-muted">This week, and the last four weeks at a glance.</p>
            <Card className="mt-3 divide-y divide-border px-5">
              {priorities.map((p) => {
                const series = weeks.map((list) => priorityStat(p, list, crutchWords));
                const cur = series[3];
                const change = describeChange(cur, series[2], "last week");
                const vals = series.map((x) => x.value ?? 0);
                const max = Math.max(...vals, 0.0001);
                return (
                  <div key={p} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
                    <div className="min-w-[200px] flex-1">
                      <p className="flex items-center gap-2 text-[13px] font-medium">
                        <Shape priority={p} size={16} />
                        {PRIORITY_INFO[p].label}
                      </p>
                      <p className="mt-1 text-[14px]">
                        <span className="text-[20px] font-semibold tabular-nums">{cur.display}</span>{" "}
                        <span className="text-muted">{cur.hits != null ? `stories ${cur.label}` : cur.label} this week</span>
                      </p>
                      <p className={`mt-0.5 text-[12.5px] ${change?.tone === "good" ? "font-medium text-accent" : "text-muted"}`}>
                        {change?.text ?? "Not enough to compare yet"}
                      </p>
                    </div>
                    <div className="flex h-11 items-end gap-1.5" role="img" aria-label={`Last four weeks: ${series.map((x) => x.display).join(", ")}`}>
                      {series.map((x, i) => (
                        <div key={i} className="flex flex-col items-center gap-1">
                          <div
                            className="w-4 rounded-t-[4px]"
                            style={{
                              height: x.value == null ? 2 : Math.max(3, (vals[i] / max) * 30),
                              background: `linear-gradient(${PRIORITY_STYLE[p].from}, ${PRIORITY_STYLE[p].to})`,
                              opacity: i === 3 ? 1 : 0.4,
                            }}
                          />
                          <span className="text-[10.5px] text-muted">{i === 3 ? "now" : `${3 - i}w`}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </Card>
          </section>

          <AdmireSection />
        </div>

        <aside aria-labelledby="about">
          <h2 id="about" className="text-[16px] font-semibold">About how you talk</h2>
          <p className="mt-1 text-[13px] leading-[20px] text-muted lg:h-10">For your information. Only your priorities are scored.</p>
          <Card className="mt-3 p-5">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
              {facts.map((f) => (
                <div key={f.label}>
                  <dt className="text-[12px] text-muted">{f.label}</dt>
                  <dd className="mt-0.5 text-[20px] font-semibold tabular-nums">{f.value}</dd>
                </div>
              ))}
            </dl>
            <dl className="mt-5 flex flex-col gap-4 border-t border-border pt-5 text-[14px]">
              <div>
                <dt className="text-[12px] text-muted">Rewrite style you pick</dt>
                <dd className="mt-0.5">
                  {pref.top ? (
                    <>
                      <span className="font-medium">{APPROACH_LABEL[pref.top]}</span>
                      <span className="text-muted"> · {pref.counts[pref.top]} of {pref.total} picks</span>
                    </>
                  ) : (
                    <span className="text-muted">No picks yet. Tap “Sounds like me” on a rewrite you like.</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-muted">Crutch words you use most</dt>
                <dd className="mt-0.5">{topCrutch.length ? topCrutch.map(([w, c]) => `“${w}” ×${c}`).join(" · ") : "None so far"}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-muted">Feelings you&apos;ve named</dt>
                <dd className="mt-0.5">{feelings.length ? feelings.join(", ") : "None named yet"}</dd>
              </div>
            </dl>
          </Card>

          <div className="mt-6">
            <section aria-labelledby="focus-timeline">
              <h2 id="focus-timeline" className="text-[16px] font-semibold">Your focus over time</h2>
              <p className="mt-1 text-[13px] text-muted">Each time you took a focus suggestion.</p>
              <Card className="mt-3 p-5">
                {settings.focusHistory.length ? (
                  <ol className="relative flex flex-col gap-4 border-l border-border pl-5">
                    {settings.focusHistory
                      .slice()
                      .reverse()
                      .map((f) => (
                        <li key={f.at} className="relative text-[14px]">
                          <span aria-hidden className="absolute -left-[25px] top-1.5 size-2.5 rounded-full bg-accent ring-4 ring-[var(--color-card,white)]" />
                          <span className="font-medium">
                            {new Date(f.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}:
                          </span>{" "}
                          moved on to {PRIORITY_INFO[f.to].label}
                          {f.replaced && <span className="text-muted"> (instead of {PRIORITY_INFO[f.replaced].label})</span>}
                        </li>
                      ))}
                  </ol>
                ) : (
                  <p className="text-[14px] text-muted">
                    When one part of your score stays strong, we&apos;ll suggest what to work on next. What you take shows up here.
                  </p>
                )}
              </Card>
            </section>
          </div>
        </aside>
      </div>
    </PageBody>
  );
}

/** Habits as one list: priority patterns first, then the rest as information. */
function HabitList() {
  const { ai, local, loadingAI } = usePatterns();
  const main = ai
    ? ai.patterns.map((p) => ({ id: p.title, title: p.title, evidence: p.evidence, priority: p.priority }))
    : local.filter((p) => p.highlighted).slice(0, 3);
  const info = ai ? [] : local.filter((p) => !p.highlighted && p.kind !== "preference").slice(0, 3);

  if (!main.length && !info.length) {
    return (
      <p className="px-4 py-4 text-[14px] text-muted">
        {loadingAI ? "Looking across your conversations…" : "No clear pattern yet. Keep recording and they'll show up here."}
      </p>
    );
  }
  return (
    <ul className="divide-y divide-border">
      {main.map((p) => (
        <li key={p.id} className="flex items-start gap-3 px-4 py-4">
          <AiGlyph kind="flower" size={20} className="mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold leading-snug">{p.title}</p>
            <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{p.evidence}</p>
          </div>
          {p.priority && (
            <span
              className="hidden shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium sm:inline-flex"
              style={{ background: tintBg(p.priority) }}
            >
              <Shape priority={p.priority} size={12} />
              {PRIORITY_INFO[p.priority].label}
            </span>
          )}
        </li>
      ))}
      {info.map((p) => (
        <li key={p.id} className="flex items-start gap-3 px-4 py-3.5">
          <AiGlyph kind="cube" size={20} className="mt-0.5 opacity-70" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-medium text-ink/80">{p.title}</p>
            <p className="mt-0.5 text-[13px] text-muted">{p.evidence}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
