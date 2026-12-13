import { pickCounts } from "./flags";
import { APPROACH_LABEL, PRIORITY_INFO } from "./priorities";
import { crutchCounts, inRange, periodBounds, priorityStat, sum } from "./stats";
import { countCrutches, crutchListFor } from "./metrics";
import { APPROACHES, type Approach, type Conversation, type Priority, type Signal } from "./types";

/**
 * The pattern engine. Runs in the browser over stored conversations. Every rule is
 * simple and explainable, and every pattern carries its evidence ("in 4 of 5 stories").
 */

export const MIN_CONVERSATIONS = 3;
const RECENT = 5;

export type PatternKind = "habit" | "context" | "trend" | "timing" | "preference";

export interface LocalPattern {
  id: string;
  kind: PatternKind;
  title: string;
  evidence: string;
  /** The priority it relates to, or null for neutral information. */
  priority: Priority | null;
  /** True only when tied to one of the user's chosen priorities. */
  highlighted: boolean;
  strength: number; // 0–1, for ordering
}

const HABIT_TITLE: Record<Signal, string> = {
  "check-in": "You check in with the listener a lot",
  repeat: "You repeat a word instead of adding detail",
  restart: "You restart mid-story",
  "reset-phrase": "You warm up with filler before your first point",
  "vague-feeling": "You leave the feeling vague",
  "missing-setup": "You skip the setup in most stories",
  "late-point": "You save your point for the end",
};

/** Map a section label to the kind of moment it is, for the "context" rule. */
export function sectionKind(label: string) {
  const l = label.toLowerCase();
  if (/felt|feel|emotion|reaction/.test(l)) return "describing feelings";
  if (/setup|set-up|context|background|example|intro|start/.test(l)) return "setting things up";
  if (/takeaway|point|learn|result|lesson|end|why/.test(l)) return "making your point";
  return "telling what happened";
}

function mostCommon<T>(items: T[]): T | undefined {
  const m = new Map<T, number>();
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

export function detectPatterns(
  all: Conversation[],
  priorities: Priority[],
  crutchWords: string[],
  now = Date.now(),
): LocalPattern[] {
  if (all.length < MIN_CONVERSATIONS) return [];
  const recent = [...all].sort((a, b) => b.createdAt - a.createdAt).slice(0, RECENT);
  const n = recent.length;
  const out: LocalPattern[] = [];
  const mk = (p: Omit<LocalPattern, "highlighted">): LocalPattern => ({
    ...p,
    highlighted: !!p.priority && priorities.includes(p.priority),
  });

  // 1. Timing: time-to-point over 40s in most stories.
  const late = recent.filter((c) => c.metrics.timeToPointSec > 40).length;
  const timingFired = late >= 3 || (late / n > 0.5 && late >= 2);
  if (timingFired) {
    out.push(mk({
      id: "timing-late-point",
      kind: "timing",
      title: "You save your point for the end",
      evidence: `In ${late} of ${n} stories, the main point came after 40 seconds.`,
      priority: "get-to-the-point",
      strength: late / n,
    }));
  }

  // 2. Recurring habits: a signal in at least 3 of the last 5 conversations.
  const signals = new Set(recent.flatMap((c) => c.flags.map((f) => f.signal)));
  for (const s of signals) {
    if (s === "late-point" && timingFired) continue; // same story, told once
    const withIt = recent.filter((c) => c.flags.some((f) => f.signal === s));
    if (withIt.length < Math.min(3, n)) continue;
    const priority = mostCommon(withIt.flatMap((c) => c.flags.filter((f) => f.signal === s).map((f) => f.priority)))!;
    out.push(mk({
      id: `habit-${s}`,
      kind: "habit",
      title: HABIT_TITLE[s],
      evidence: `In ${withIt.length} of ${n} recent conversations.`,
      priority,
      strength: withIt.length / n,
    }));
  }

  // 3. Context: a crutch word clustered (60%+) in one kind of section.
  for (const w of crutchWords) {
    const byKind = new Map<string, number>();
    for (const c of recent) {
      for (const s of c.sections) {
        const k = countCrutches(s.text, [w])[w] ?? 0;
        if (k) byKind.set(sectionKind(s.label), (byKind.get(sectionKind(s.label)) ?? 0) + k);
      }
    }
    const total = [...byKind.values()].reduce((a, b) => a + b, 0);
    if (total < 4) continue;
    const [kind, count] = [...byKind.entries()].sort((a, b) => b[1] - a[1])[0];
    if (count / total < 0.6) continue;
    out.push(mk({
      id: `context-${w}`,
      kind: "context",
      title: `You say “${w}” most when ${kind}`,
      evidence: `${count} of the ${total} times you said it.`,
      priority: "fewer-crutch-words",
      strength: (count / total) * 0.9,
    }));
  }

  // 4. Trends: this week vs last week, called out at 15% or more.
  const b = periodBounds("week", now);
  const cur = inRange(all, b.start, b.end);
  const prev = inRange(all, b.prevStart, b.prevEnd);
  if (cur.length && prev.length) {
    const trend = (
      id: string,
      priority: Priority,
      titles: { up: string; down: string },
      a: number,
      z: number,
      betterUp: boolean | null,
    ) => {
      if (!z) return;
      const pct = Math.round(((a - z) / z) * 100);
      if (Math.abs(pct) < 15) return;
      const good = betterUp == null ? null : (pct > 0) === betterUp;
      out.push(mk({
        id: `trend-${id}`,
        kind: "trend",
        title: pct > 0 ? titles.up : titles.down,
        evidence: `${pct > 0 ? "Up" : "Down"} ${Math.abs(pct)}% from last week (${cur.length} conversation${cur.length === 1 ? "" : "s"} vs ${prev.length}).${good ? " Nice." : ""}`,
        priority,
        strength: Math.min(1, Math.abs(pct) / 50) * 0.8,
      }));
    };
    const perMin = (list: Conversation[]) => {
      const mins = list.reduce((x, c) => x + c.durationSec, 0) / 60;
      return mins ? list.reduce((x, c) => x + sum(crutchCounts(c, crutchWords)), 0) / mins : 0;
    };
    trend("crutch", "fewer-crutch-words", { up: "You're using more crutch words this week", down: "You're using fewer crutch words this week" }, perMin(cur), perMin(prev), false);
    const avg = (list: Conversation[], f: (c: Conversation) => number) => list.reduce((x, c) => x + f(c), 0) / list.length;
    trend("ttp", "get-to-the-point", { up: "You're taking longer to get to the point", down: "You're getting to the point faster" }, avg(cur, (c) => c.metrics.timeToPointSec), avg(prev, (c) => c.metrics.timeToPointSec), false);
    trend("unique", "wider-vocabulary", { up: "You're using a wider range of words", down: "Your word range narrowed a little this week" }, avg(cur, (c) => c.metrics.uniqueRatio), avg(prev, (c) => c.metrics.uniqueRatio), true);
    // Pace is never commented on unless it's a chosen priority.
    if (priorities.includes("pace")) trend("wpm", "pace", { up: "You're talking a bit faster this week", down: "You're talking a bit slower this week" }, avg(cur, (c) => c.metrics.wpm), avg(prev, (c) => c.metrics.wpm), null);
  }

  // 5. Preference: which rewrite style you pick most.
  const pref = preferenceSummary(all);
  if (pref.top && pref.total >= 2) {
    out.push(mk({
      id: "preference",
      kind: "preference",
      title: `You prefer “${APPROACH_LABEL[pref.top]}” rewrites`,
      evidence: `You picked it ${pref.counts[pref.top]} of ${pref.total} times. It's shown first now.`,
      priority: null,
      strength: 0.5,
    }));
  }

  return out.sort((a, b) => Number(b.highlighted) - Number(a.highlighted) || b.strength - a.strength);
}

export function preferenceSummary(all: Conversation[]) {
  const counts = pickCounts(all);
  const total = APPROACHES.reduce((a, k) => a + counts[k], 0);
  const top = total ? (APPROACHES.slice().sort((a, b) => counts[b] - counts[a])[0] as Approach) : null;
  return { counts, total, top };
}

/**
 * The numbers-only summary sent to /api/patterns. No transcripts, no quotes: only counts,
 * rates, section kinds and the vague words themselves (so it can suggest new words).
 */
export function buildPatternSummary(
  all: Conversation[],
  priorities: Priority[],
  crutchWords: string[],
  local: LocalPattern[],
  now = Date.now(),
) {
  const recent = [...all].sort((a, b) => b.createdAt - a.createdAt).slice(0, 10);
  const b = periodBounds("week", now);
  const cur = inRange(all, b.start, b.end);
  const prev = inRange(all, b.prevStart, b.prevEnd);
  return {
    priorities,
    conversationCount: all.length,
    conversations: recent.map((c) => {
      const crutchByKind: Record<string, number> = {};
      for (const s of c.sections) {
        const k = sum(countCrutches(s.text, crutchListFor(crutchWords, c.language)));
        if (k) crutchByKind[sectionKind(s.label)] = (crutchByKind[sectionKind(s.label)] ?? 0) + k;
      }
      const signals: Record<string, number> = {};
      for (const f of c.flags) signals[f.signal] = (signals[f.signal] ?? 0) + 1;
      return {
        daysAgo: Math.floor((now - c.createdAt) / 86_400_000),
        durationSec: c.durationSec,
        wordsPerMinute: c.metrics.wpm,
        uniqueWordRatio: c.metrics.uniqueRatio,
        timeToPointSec: c.metrics.timeToPointSec,
        crutchWords: crutchCounts(c, crutchWords),
        crutchBySectionKind: crutchByKind,
        signals,
        feelingWordsUsed: c.metrics.feelingWords.length,
        vagueWords: c.vagueWords.map((v) => v.word).slice(0, 6),
        language: c.language ?? "en",
      };
    }),
    thisWeekVsLastWeek: priorities.map((p) => ({
      priority: p,
      label: PRIORITY_INFO[p].label,
      thisWeek: priorityStat(p, cur, crutchWords).display,
      lastWeek: priorityStat(p, prev, crutchWords).display,
    })),
    rewritePicks: pickCounts(all),
    detectedPatterns: local.map((p) => ({ title: p.title, evidence: p.evidence, priority: p.priority })),
  };
}
export type PatternSummary = ReturnType<typeof buildPatternSummary>;
