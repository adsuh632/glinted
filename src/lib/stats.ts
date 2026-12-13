import { countCrutches } from "./metrics";
import { PRIORITY_INFO } from "./priorities";
import type { Conversation, Priority } from "./types";

/** All counts are worked out on this device from stored transcripts. Never by the AI. */

export type Range = "today" | "week" | "month";
const DAY = 86_400_000;

export function startOfDay(ts = Date.now()) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** [start, end) of the current period and the one before it. */
export function periodBounds(range: Range, now = Date.now()) {
  const today = startOfDay(now);
  const len = range === "today" ? 1 : range === "week" ? 7 : 30;
  const start = today - (len - 1) * DAY;
  return { start, end: now + 1, prevStart: start - len * DAY, prevEnd: start, days: len };
}

export function inRange(list: Conversation[], start: number, end: number) {
  return list.filter((c) => c.createdAt >= start && c.createdAt < end);
}

/** Crutch counts recomputed with the CURRENT list, so Settings edits apply to past conversations. */
export function crutchCounts(c: Conversation, crutchWords: string[]) {
  return countCrutches(c.sections.map((s) => s.text).join(" "), crutchWords);
}

export function totalCrutches(list: Conversation[], crutchWords: string[]) {
  const out: Record<string, number> = {};
  for (const c of list) {
    for (const [w, n] of Object.entries(crutchCounts(c, crutchWords))) out[w] = (out[w] ?? 0) + n;
  }
  return out;
}

export function sum(o: Record<string, number>) {
  return Object.values(o).reduce((a, b) => a + b, 0);
}

export interface PriorityStat {
  priority: Priority;
  /** Numeric value used for trends (null when there's nothing to measure). */
  value: number | null;
  display: string;
  label: string;
  /** Which direction is progress. "none" for Pace: there is no right speed. */
  better: "up" | "down" | "none";
  /** For count-based stats ("2 of 5"), how many hit it. */
  hits?: number;
  of?: number;
}

const TTP_GOAL = 40; // seconds

function hasPriorityFlag(c: Conversation, p: Priority) {
  return c.flags.some((f) => f.priority === p);
}

/** For the yes/no priorities: did this one conversation do it? Null for the measured ones. */
export function meets(p: Priority, c: Conversation): boolean | null {
  switch (p) {
    case "get-to-the-point":
      return c.metrics.timeToPointSec <= TTP_GOAL;
    case "setup-first":
      return !hasPriorityFlag(c, "setup-first");
    case "name-the-feeling":
      return c.metrics.feelingWords.length > 0 && !c.flags.some((f) => f.signal === "vague-feeling");
    default:
      return null;
  }
}

/** "2 of 3" said in words, so a single story doesn't read as a score. */
export function inWords(hits: number, n: number) {
  if (n === 0) return "No stories yet";
  if (hits === 0) return "Not yet";
  if (hits === n) return n === 1 ? "Yes, you did" : n === 2 ? "Both times" : "Every time";
  const r = hits / n;
  if (r >= 0.75) return "Most of the time";
  if (r > 0.5) return "More often than not";
  if (r === 0.5) return "Half the time";
  if (r >= 0.25) return "Sometimes";
  return "Once in a while";
}

/** One headline number per priority, over a set of conversations. */
export function priorityStat(p: Priority, list: Conversation[], crutchWords: string[]): PriorityStat {
  const n = list.length;
  const ofN = (hits: number, label: string, better: "up" = "up"): PriorityStat => ({
    priority: p,
    value: n ? hits / n : null,
    display: n ? `${hits} of ${n}` : "—",
    label,
    better,
    hits,
    of: n,
  });
  switch (p) {
    case "get-to-the-point":
      return ofN(list.filter((c) => meets(p, c)).length, `got to the point within ${TTP_GOAL}s`);
    case "setup-first":
      return ofN(list.filter((c) => meets(p, c)).length, "gave the setup first");
    case "name-the-feeling":
      return ofN(list.filter((c) => meets(p, c)).length, "named the feeling");
    case "fewer-crutch-words": {
      const mins = list.reduce((a, c) => a + c.durationSec, 0) / 60;
      const total = sum(totalCrutches(list, crutchWords));
      const perMin = mins > 0 ? total / mins : null;
      return {
        priority: p,
        value: perMin,
        display: perMin == null ? "—" : perMin.toFixed(1),
        label: "crutch words per minute",
        better: "down",
      };
    }
    case "wider-vocabulary": {
      const avg = n ? list.reduce((a, c) => a + c.metrics.uniqueRatio, 0) / n : null;
      return {
        priority: p,
        value: avg,
        display: avg == null ? "—" : `${Math.round(avg * 100)}%`,
        label: "of your words were different words",
        better: "up",
      };
    }
    case "pace": {
      const words = list.reduce((a, c) => a + c.metrics.wordCount, 0);
      const mins = list.reduce((a, c) => a + c.durationSec, 0) / 60;
      const wpm = mins > 0 ? Math.round(words / mins) : null;
      return {
        priority: p,
        value: wpm,
        display: wpm == null ? "—" : `${wpm}`,
        label: "words per minute",
        better: "none",
      };
    }
  }
}

export interface Change {
  text: string;
  /** Short form for a pill: "↑ 12%", "↑ from 0 of 2". */
  short?: string;
  tone: "good" | "bad" | "neutral";
}

/** Change vs the previous period, phrased plainly. */
export function describeChange(cur: PriorityStat, prev: PriorityStat, prevLabel: string): Change | null {
  if (cur.value == null || prev.value == null) return null;
  if (cur.hits != null && prev.hits != null) {
    const pc = Math.round(cur.value * 100);
    const pp = Math.round(prev.value * 100);
    if (pc === pp) return { text: `Same as ${prevLabel}`, tone: "neutral" };
    const up = pc > pp;
    return {
      text: `${up ? "↑" : "↓"} from ${inWords(prev.hits, prev.of ?? 0).toLowerCase()} ${prevLabel}`,
      short: `${up ? "↑" : "↓"} ${Math.abs(pc - pp)} pts`,
      tone: up ? "good" : "bad",
    };
  }
  if (prev.value === 0) return null;
  const pct = Math.round(((cur.value - prev.value) / prev.value) * 100);
  if (pct === 0) return { text: `Same as ${prevLabel}`, tone: "neutral" };
  const up = pct > 0;
  const tone = cur.better === "none" ? "neutral" : (up === (cur.better === "up") ? "good" : "bad");
  return { text: `${up ? "↑" : "↓"} ${Math.abs(pct)}% from ${prevLabel}`, short: `${up ? "↑" : "↓"} ${Math.abs(pct)}%`, tone };
}

export function prevLabel(range: Range) {
  return range === "today" ? "yesterday" : range === "week" ? "last week" : "last month";
}

/** Crutch words per day for the last `days` days (oldest first). */
export function crutchesPerDay(list: Conversation[], crutchWords: string[], days: number, now = Date.now()) {
  const today = startOfDay(now);
  return Array.from({ length: days }, (_, i) => {
    const start = today - (days - 1 - i) * DAY;
    const dayList = inRange(list, start, start + DAY);
    return { start, total: sum(totalCrutches(dayList, crutchWords)), conversations: dayList.length };
  });
}

/** Five words to try, from vague words actually used (most recent first). */
export function wordsToTry(list: Conversation[], n = 5) {
  const out: { word: string; insteadOf: string }[] = [];
  const seen = new Set<string>();
  for (const c of list) {
    for (const v of c.vagueWords) {
      for (const s of v.suggestions) {
        const k = s.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ word: s, insteadOf: v.word });
        break; // one per vague word first, for variety
      }
    }
  }
  // Second pass fills up with remaining suggestions.
  for (const c of list) for (const v of c.vagueWords) for (const s of v.suggestions) {
    if (out.length >= n) break;
    if (!seen.has(s.toLowerCase())) {
      seen.add(s.toLowerCase());
      out.push({ word: s, insteadOf: v.word });
    }
  }
  return out.slice(0, n);
}

// A small fallback list so "word of the day" works before any vague words are recorded.
const STARTER_WORDS = [
  { word: "overwhelmed", insteadOf: "it was a lot", meaning: "too much at once" },
  { word: "relieved", insteadOf: "it was fine", meaning: "the worry lifted" },
  { word: "frustrated", insteadOf: "annoying", meaning: "blocked from what you wanted" },
  { word: "sheepish", insteadOf: "awkward", meaning: "a little embarrassed" },
  { word: "rattled", insteadOf: "crazy", meaning: "shaken up" },
  { word: "thrilled", insteadOf: "so good", meaning: "very happy" },
  { word: "hectic", insteadOf: "crazy busy", meaning: "fast and chaotic" },
];

export function wordOfTheDay(list: Conversation[], now = Date.now()) {
  const pool = wordsToTry(list, 7);
  const dayIndex = Math.floor(startOfDay(now) / DAY);
  if (pool.length) return { ...pool[dayIndex % pool.length], meaning: null as string | null };
  return STARTER_WORDS[dayIndex % STARTER_WORDS.length];
}

export function focusFor(top: Priority | undefined) {
  return top ? PRIORITY_INFO[top] : null;
}

// Everyday words that say nothing about how you talk, left out of "words you said most".
const STOPWORDS = new Set(
  `a about above after again all also am an and any are aren't as at be because been before being below between both but by
  can can't could couldn't did didn't do does doesn't doing don't down during each few for from further get got had hadn't has
  hasn't have haven't having he he'd he'll he's her here here's hers herself him himself his how i i'd i'll i'm i've if in into
  is isn't it it's its itself just let's me more most mustn't my myself no nor not of off on once only or other ought our ours
  ourselves out over own really same she she'd she'll she's should shouldn't so some such than that that's the their theirs
  them themselves then there there's these they they'd they'll they're they've this those through to too under until up very
  was wasn't we we'd we'll we're we've were weren't what what's when when's where where's which while who who's whom why why's
  with won't would wouldn't you you'd you'll you're you've your yours yourself yourselves said say says going go went gonna
  wanna one two thing things yeah oh okay ok well even still back just know think like um uh`.split(/\s+/),
);

export interface WordCount {
  word: string;
  count: number;
  /** Same word's count in the comparison period. */
  prev: number;
  crutch: boolean;
}

/**
 * The words and phrases you said most: your crutch words plus the content words you
 * repeat. Counted on this device.
 */
export function topWords(list: Conversation[], prevList: Conversation[], crutchWords: string[], n = 6): WordCount[] {
  const text = (l: Conversation[]) => l.map((c) => c.sections.map((s) => s.text).join(" ")).join(" ");
  const cur = text(list);
  const prev = text(prevList);
  const crutch = countCrutches(cur, crutchWords);
  const prevCrutch = countCrutches(prev, crutchWords);
  const crutchTokens = new Set(crutchWords.flatMap((w) => w.toLowerCase().split(/\s+/)));

  const freq = (t: string) => {
    const m = new Map<string, number>();
    for (const w of t.toLowerCase().match(/[a-z']+/g) ?? []) {
      if (w.length < 4 || STOPWORDS.has(w) || crutchTokens.has(w)) continue;
      m.set(w, (m.get(w) ?? 0) + 1);
    }
    return m;
  };
  const curF = freq(cur);
  const prevF = freq(prev);

  const out: WordCount[] = [
    ...Object.entries(crutch).map(([word, count]) => ({ word, count, prev: prevCrutch[word] ?? 0, crutch: true })),
    ...[...curF.entries()]
      .filter(([, c]) => c >= 2)
      .map(([word, count]) => ({ word, count, prev: prevF.get(word) ?? 0, crutch: false })),
  ];
  return out.sort((a, b) => b.count - a.count || (a.crutch ? -1 : 1)).slice(0, n);
}

export type DailyMetric = "crutch" | "wpm" | "moments";

/**
 * One value per day for this period and the same weekday/offset in the previous one.
 * Counts are 0 on quiet days; speaking speed is null (a gap) when nothing was recorded.
 */
export function dailyCompare(
  list: Conversation[],
  metric: DailyMetric,
  days: number,
  crutchWords: string[],
  priorities: Priority[],
  now = Date.now(),
) {
  const today = startOfDay(now);
  const value = (start: number) => {
    const day = inRange(list, start, start + DAY);
    if (metric === "crutch") return sum(totalCrutches(day, crutchWords));
    if (metric === "moments") return day.reduce((a, c) => a + c.flags.filter((f) => priorities.includes(f.priority)).length, 0);
    const words = day.reduce((a, c) => a + c.metrics.wordCount, 0);
    const mins = day.reduce((a, c) => a + c.durationSec, 0) / 60;
    return mins > 0 ? Math.round(words / mins) : null;
  };
  return Array.from({ length: days }, (_, i) => {
    const start = today - (days - 1 - i) * DAY;
    return { start, cur: value(start), prev: value(start - days * DAY) };
  });
}
