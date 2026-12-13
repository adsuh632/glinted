"use client";

import Link from "next/link";
import { PRIORITY_INFO } from "@/lib/priorities";
import { MIN_CONVERSATIONS } from "@/lib/patterns";
import { usePatterns } from "@/lib/use-patterns";
import { Card, Label, Skeleton } from "../ui";
import { AiGlyph } from "../AiGlyph";
import { Shape, tintBg } from "../Shape";

/**
 * Pattern cards on Insights. Prefers the AI-written cards (from numbers only) and falls
 * back to the local engine. Only patterns tied to your priorities are highlighted.
 */
export function PatternCards({ compact = false }: { compact?: boolean }) {
  const { ready, count, enough, local, ai, loadingAI } = usePatterns();

  if (!ready) return <Skeleton className="h-36" />;

  if (!enough) {
    return (
      <Card className="p-5">
        <Label>Pattern this week</Label>
        <p className="mt-1.5 text-[16px] font-semibold">Record {MIN_CONVERSATIONS} conversations to see patterns</p>
        <div className="mt-3 flex gap-1.5" aria-label={`${count} of ${MIN_CONVERSATIONS} recorded`}>
          {Array.from({ length: MIN_CONVERSATIONS }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i < count ? "bg-accent" : "bg-black/[0.07]"}`} />
          ))}
        </div>
        <p className="mt-2 text-[13px] text-muted">{count} of {MIN_CONVERSATIONS} so far.</p>
      </Card>
    );
  }

  const cards = ai
    ? ai.patterns.map((p) => ({ title: p.title, evidence: p.evidence, priority: p.priority, highlighted: true }))
    : local.filter((p) => p.highlighted).slice(0, 3);
  const neutral = ai ? [] : local.filter((p) => !p.highlighted && p.kind !== "preference").slice(0, compact ? 1 : 3);

  if (cards.length === 0 && loadingAI) {
    return (
      <Card className="p-5" aria-busy>
        <Label>Pattern this week</Label>
        <Skeleton className="mt-3 h-5 w-3/4" />
        <Skeleton className="mt-2 h-4 w-1/2" />
        <p className="mt-3 text-[13px] text-muted">Looking across your conversations…</p>
      </Card>
    );
  }

  const shown = compact ? cards.slice(0, 1) : cards;

  return (
    <div className="flex flex-col gap-4">
      {shown.length > 0 ? (
        shown.map((p, i) => (
          <Card key={p.title} className="p-5">
            <div className="flex items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5">
                <AiGlyph kind="flower" size={18} />
                {i === 0 ? "Pattern this week" : "Also noticed"}
              </Label>
              {p.priority && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium text-ink"
                  style={{ background: tintBg(p.priority) }}
                >
                  <Shape priority={p.priority} size={12} />
                  {PRIORITY_INFO[p.priority].label}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-[18px] font-semibold leading-snug">{p.title}</p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">{p.evidence}</p>
          </Card>
        ))
      ) : (
        <Card className="p-5">
          <Label>Pattern this week</Label>
          <p className="mt-1.5 text-[16px] font-semibold">No clear pattern for your priorities yet</p>
          <p className="mt-2 text-[14px] text-muted">Patterns show up when something happens in at least 3 of your last 5 conversations.</p>
        </Card>
      )}
      {!compact &&
        neutral.map((p) => (
          <div key={p.id} className="rounded-card border border-dashed border-border px-5 py-4">
            <Label>For your information</Label>
            <p className="mt-1 text-[15px] font-medium text-ink/80">{p.title}</p>
            <p className="mt-1 text-[13px] text-muted">{p.evidence}</p>
          </div>
        ))}
      {compact && (
        <Link href="/profile" className="-mt-1 self-end text-[13px] text-muted hover:text-ink">
          See your speaking profile →
        </Link>
      )}
    </div>
  );
}
