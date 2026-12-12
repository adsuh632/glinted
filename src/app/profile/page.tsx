"use client";

import { APPROACH_LABEL, PRIORITY_INFO } from "@/lib/priorities";
import { MIN_CONVERSATIONS, preferenceSummary } from "@/lib/patterns";
import { buildSamples } from "@/lib/sample-data";
import { addConversations, useConversations, useSettings } from "@/lib/storage";
import { describeChange, inRange, priorityStat, startOfDay, sum, totalCrutches } from "@/lib/stats";
import { APPROACHES, type Conversation } from "@/lib/types";
import { useNow } from "@/lib/use-now";
import { Button, Card, Label, PageBody, PageHeader, Skeleton } from "@/components/ui";
import { PatternCards } from "@/components/insights/PatternCards";
import { PRIORITY_STYLE, Shape } from "@/components/Shape";

const WEEK = 7 * 86_400_000;

function SectionTitle({ id, children, hint }: { id: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-4">
      <h2 id={id} className="text-[20px] font-semibold">{children}</h2>
      {hint && <p className="mt-1 text-[14px] text-muted">{hint}</p>}
    </div>
  );
}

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

  return (
    <PageBody className="max-w-[960px]">
      {header}

      <section aria-labelledby="habits" className="mt-10">
        <SectionTitle id="habits" hint="Something that shows up in at least 3 of your last 5 conversations. Highlighted when it's one of your priorities.">
          Your habits
        </SectionTitle>
        <PatternCards />
      </section>

      <section aria-labelledby="styles" className="mt-12">
        <SectionTitle id="styles" hint="Every “Sounds like me” you pick teaches glinted your style. Your favorite is shown first, and the AI is told about it.">
          Rewrite styles you prefer
        </SectionTitle>
        <Card className="p-6">
          {pref.total === 0 ? (
            <p className="text-[14px] text-muted">
              No picks yet. Open a moment in any conversation and tap “Sounds like me” on the version that does.
            </p>
          ) : (
            <ul className="flex flex-col gap-4">
              {APPROACHES.map((a) => {
                const count = pref.counts[a];
                const pct = Math.round((count / pref.total) * 100);
                return (
                  <li key={a}>
                    <div className="flex items-baseline justify-between text-[14px]">
                      <span className={a === pref.top ? "font-semibold" : ""}>
                        {APPROACH_LABEL[a]}
                        {a === pref.top && <span className="ml-2 text-[12px] font-medium text-accent">Your favorite</span>}
                      </span>
                      <span className="tabular-nums text-muted">{count} pick{count === 1 ? "" : "s"}</span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-black/[0.05]" aria-hidden>
                      <div
                        className={`h-2 rounded-full transition-[width] duration-500 ${a === pref.top ? "bg-accent" : "bg-accent/40"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </section>

      <section aria-labelledby="trends" className="mt-12">
        <SectionTitle id="trends" hint="This week compared with last week, and the last four weeks at a glance.">
          How your priorities are trending
        </SectionTitle>
        <div className="flex flex-col gap-3">
          {priorities.map((p) => {
            const series = weeks.map((list) => priorityStat(p, list, crutchWords));
            const cur = series[3];
            const change = describeChange(cur, series[2], "last week");
            const vals = series.map((s) => s.value ?? 0);
            const max = Math.max(...vals, 0.0001);
            return (
              <Card key={p} className="flex flex-wrap items-center gap-6 p-5">
                <div className="min-w-[200px] flex-1">
                  <p className="flex items-center gap-2 text-[13px] font-medium">
                    <Shape priority={p} size={18} />
                    {PRIORITY_INFO[p].label}
                  </p>
                  <p className="mt-1.5 text-[24px] font-semibold tabular-nums">{cur.display}</p>
                  <p className="text-[13px] text-muted">{cur.hits != null ? `stories ${cur.label}` : cur.label} this week</p>
                </div>
                <p className={`text-[13px] font-medium ${change?.tone === "good" ? "text-accent" : "text-muted"}`}>
                  {change?.text ?? "Not enough to compare yet"}
                </p>
                <div className="flex h-12 items-end gap-1.5" role="img" aria-label={`Last four weeks: ${series.map((s) => s.display).join(", ")}`}>
                  {series.map((s, i) => (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <div
                        className="w-5 rounded-t-[4px]"
                        style={{
                          height: s.value == null ? 2 : Math.max(3, (vals[i] / max) * 36),
                          background: `linear-gradient(${PRIORITY_STYLE[p].from}, ${PRIORITY_STYLE[p].to})`,
                          opacity: i === 3 ? 1 : 0.4,
                        }}
                      />
                      <span className="text-[10.5px] text-muted">{i === 3 ? "now" : `${3 - i}w`}</span>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="glance" className="mt-12">
        <SectionTitle id="glance" hint="For your information. These aren't scored unless they're one of your priorities.">
          At a glance
        </SectionTitle>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { v: `${Math.round(avg((c) => c.metrics.wpm))}`, l: "words per minute, on average" },
            { v: `${Math.round(avg((c) => c.metrics.timeToPointSec))}s`, l: "to reach your point, on average" },
            { v: `${Math.round(avg((c) => c.metrics.uniqueRatio) * 100)}%`, l: "of your words were different words" },
            { v: `${sum(crutch)}`, l: "crutch words in total" },
          ].map((s) => (
            <div key={s.l} className="rounded-[12px] border border-border bg-card px-4 py-4">
              <p className="text-[22px] font-semibold tabular-nums">{s.v}</p>
              <p className="mt-1 text-[12.5px] leading-snug text-muted">{s.l}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-[12px] border border-border bg-card px-4 py-4">
            <Label>Crutch words you use most</Label>
            <p className="mt-1.5 text-[14px]">
              {topCrutch.length ? topCrutch.map(([w, c]) => `“${w}” ×${c}`).join(" · ") : "None so far"}
            </p>
          </div>
          <div className="rounded-[12px] border border-border bg-card px-4 py-4">
            <Label>Feelings you&apos;ve named</Label>
            <p className="mt-1.5 text-[14px]">{feelings.length ? feelings.join(", ") : "None named yet"}</p>
          </div>
        </div>
      </section>
    </PageBody>
  );
}
