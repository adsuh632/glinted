import { VOCABULARY } from "@/data/vocabulary";
import { countPhrase } from "./metrics";
import { PRIORITY_INFO } from "./priorities";
import { crutchCounts } from "./stats";
import type { Conversation, Priority, Signal } from "./types";

/**
 * The Glint score. Personal by design: it only uses the priorities you picked, and it's only ever
 * compared with your own past conversations. Worked out on this device, the same way every time.
 * The formulas are written up in BUILD_LOG.md (Revision 4) and, in plain words, in the
 * "How your score works" popover.
 */

export type Part = "picture" | "flow";
export const PART_LABEL: Record<Part, string> = { picture: "Picture", flow: "Flow" };
export const PART_OF: Record<Priority, Part> = {
  "name-the-feeling": "picture",
  "wider-vocabulary": "picture",
  "setup-first": "picture",
  "fewer-crutch-words": "flow",
  "get-to-the-point": "flow",
  pace: "flow",
};
export const PART_HINT: Record<Part, string> = {
  picture: "how well they can see it: feelings, the right words, the setup",
  flow: "how smoothly it comes out: few fillers, an early point, a steady pace",
};

/** Placeholders that stand in for a real feeling. */
export const VAGUE_PLACEHOLDERS = ["crazy", "a lot", "a whole thing", "whatever", "weird", "so annoying"];

/** Comfortable conversational pace, words per minute. */
export const PACE_RANGE = [130, 170] as const;
/** A pause this long in the middle of a sentence counts as a blank. */
export const PAUSE_SEC = 3;
/** How many past conversations "your average" looks back over. */
export const AVERAGE_OF = 10;

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const sig = (c: Conversation, s: Signal) => c.flags.filter((f) => f.signal === s).length;

/** Blank pauses over PAUSE_SEC in the middle of a sentence, from the timing (recordings only). */
export function blankPauses(c: Conversation) {
  const t = c.timeline;
  if (!t || t.length < 2) return 0;
  let n = 0;
  for (let i = 1; i < t.length; i++) {
    const gap = t[i].start - t[i - 1].end;
    if (gap > PAUSE_SEC && !/[.!?]["”']?\s*$/.test(t[i - 1].text)) n++;
  }
  return n;
}

export interface Detail {
  crutch: { word: string; count: number }[];
  checkIns: number;
  restarts: number;
  resets: number;
  pauses: number;
  latePoints: number;
  missingSetup: number;
  named: string[];
  vague: string[];
  advanced: string[];
  wpm: number;
  timeToPointSec: number;
}

export function detailOf(c: Conversation, crutchWords: string[]): Detail {
  const text = c.sections.map((s) => s.text).join(" ");
  const cc = crutchCounts(c, crutchWords);
  const found = VAGUE_PLACEHOLDERS.filter((v) => countPhrase(text, v) > 0);
  // A flagged vague phrase counts once: skip it when it's just a longer quote around a placeholder.
  const flagged = c.flags
    .filter((f) => f.signal === "vague-feeling")
    .map((f) => f.quote.toLowerCase())
    .filter((q) => !found.some((v) => countPhrase(q, v) > 0));
  const vague = [...found, ...flagged];
  return {
    crutch: Object.entries(cc)
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count),
    checkIns: sig(c, "check-in"),
    restarts: sig(c, "restart"),
    resets: sig(c, "reset-phrase"),
    pauses: blankPauses(c),
    latePoints: sig(c, "late-point"),
    missingSetup: c.flags.filter((f) => f.signal === "missing-setup" || f.priority === "setup-first").length,
    named: c.metrics.feelingWords,
    vague: Array.from(new Set(vague)),
    advanced: VOCABULARY.map((v) => v.word).filter((w) => countPhrase(text, w) > 0),
    wpm: c.metrics.wpm,
    timeToPointSec: c.metrics.timeToPointSec,
  };
}

/** One priority's sub-score for one conversation, 0 to 100. */
export function subScore(p: Priority, c: Conversation, d: Detail): number {
  const words = Math.max(c.metrics.wordCount, 1);
  const per100 = (n: number) => (n / words) * 100;
  // Restarts, reset phrases and blank pauses pull down the Flow priorities.
  const flowHits = d.restarts + d.resets + d.pauses;
  const flowPenalty = Math.min(25, 6 * flowHits);
  const crutchTotal = d.crutch.reduce((a, x) => a + x.count, 0);
  switch (p) {
    case "fewer-crutch-words":
      return clamp(100 - 9 * per100(crutchTotal + d.checkIns) - flowPenalty);
    case "get-to-the-point":
      return clamp(100 - 2 * Math.max(0, d.timeToPointSec - 8) - 15 * d.latePoints - flowPenalty);
    case "pace": {
      const [lo, hi] = PACE_RANGE;
      const off = d.wpm < lo ? lo - d.wpm : d.wpm > hi ? d.wpm - hi : 0;
      return clamp(100 - 1.5 * off - flowPenalty);
    }
    case "name-the-feeling": {
      const named = d.named.length;
      return clamp((100 * (named + 0.5)) / (named + d.vague.length + 1));
    }
    case "wider-vocabulary": {
      const variety = ((c.metrics.uniqueRatio - 0.55) / 0.25) * 100;
      return clamp(variety - 12 * c.vagueWords.length + Math.min(30, 10 * d.advanced.length));
    }
    case "setup-first":
      return clamp(100 - 30 * d.missingSetup);
  }
}

export interface Score {
  id: string;
  createdAt: number;
  total: number;
  subs: Partial<Record<Priority, number>>;
  parts: Partial<Record<Part, number>>;
  detail: Detail;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function scoreOf(c: Conversation, priorities: Priority[], crutchWords: string[]): Score {
  const d = detailOf(c, crutchWords);
  const subs: Score["subs"] = {};
  for (const p of priorities) subs[p] = subScore(p, c, d);
  const parts: Score["parts"] = {};
  for (const part of ["picture", "flow"] as Part[]) {
    const mine = priorities.filter((p) => PART_OF[p] === part);
    if (mine.length) parts[part] = Math.round(avg(mine.map((p) => subs[p]!)));
  }
  return {
    id: c.id,
    createdAt: c.createdAt,
    total: Math.round(avg(priorities.map((p) => subs[p]!))),
    subs,
    parts,
    detail: d,
  };
}

/** Every analyzed conversation's score, oldest first. */
export function scoreHistory(list: Conversation[], priorities: Priority[], crutchWords: string[]): Score[] {
  if (!priorities.length) return [];
  return list
    .filter((c) => !c.analysisError)
    .slice()
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((c) => scoreOf(c, priorities, crutchWords));
}

export interface ScoreView {
  score: Score;
  /** Average of up to the 10 conversations before this one. Null for your first. */
  average: number | null;
  partAverage: Partial<Record<Part, number>>;
  subAverage: Partial<Record<Priority, number>>;
  personalBest: boolean;
  previous: number;
}

/** A conversation's score in context: against your own last 10. */
export function viewFor(history: Score[], id: string): ScoreView | null {
  const i = history.findIndex((s) => s.id === id);
  if (i < 0) return null;
  const score = history[i];
  const before = history.slice(Math.max(0, i - AVERAGE_OF), i);
  const partAverage: ScoreView["partAverage"] = {};
  for (const part of Object.keys(score.parts) as Part[]) partAverage[part] = Math.round(avg(before.map((s) => s.parts[part] ?? 0)));
  const subAverage: ScoreView["subAverage"] = {};
  for (const p of Object.keys(score.subs) as Priority[]) subAverage[p] = Math.round(avg(before.map((s) => s.subs[p] ?? 0)));
  return {
    score,
    average: before.length ? Math.round(avg(before.map((s) => s.total))) : null,
    partAverage,
    subAverage,
    // Your highest yet, once there are a few to beat.
    personalBest: history.slice(0, i).length >= 3 && history.slice(0, i).every((s) => score.total > s.total),
    previous: before.length,
  };
}

export interface Reason {
  part: Part;
  delta: number;
  because: string[];
}

/** What pulled a below-average score down, part by part, in plain words. */
export function reasonsFor(v: ScoreView): Reason[] {
  const out: Reason[] = [];
  const d = v.score.detail;
  for (const part of Object.keys(v.score.parts) as Part[]) {
    const delta = (v.score.parts[part] ?? 0) - (v.partAverage[part] ?? 0);
    if (delta >= 0) continue;
    const because: string[] = [];
    const subs = (Object.keys(v.score.subs) as Priority[]).filter((p) => PART_OF[p] === part);
    for (const p of subs) {
      if ((v.score.subs[p] ?? 0) >= (v.subAverage[p] ?? 0)) continue;
      if (p === "fewer-crutch-words") {
        d.crutch.slice(0, 2).forEach((x) => because.push(`“${x.word}” ${x.count} time${x.count === 1 ? "" : "s"}`));
        if (d.checkIns) because.push(`${d.checkIns} check-in${d.checkIns === 1 ? "" : "s"}`);
      }
      if (p === "get-to-the-point") {
        if (d.latePoints) because.push("the point came late");
        else because.push(`about ${d.timeToPointSec}s before the point`);
      }
      if (p === "pace") because.push(`${d.wpm} words a minute`);
      if (p === "name-the-feeling") {
        if (d.vague.length) because.push(d.vague.slice(0, 2).map((x) => `“${x}”`).join(" and ") + " instead of a feeling");
        else if (!d.named.length) because.push("no feeling named");
      }
      if (p === "wider-vocabulary") because.push("fewer different words than usual");
      if (p === "setup-first" && d.missingSetup) because.push("jumped in before the setup");
    }
    if (part === "flow") {
      if (d.restarts) because.push(`${d.restarts} restart${d.restarts === 1 ? "" : "s"}`);
      if (d.resets) because.push(`${d.resets} reset phrase${d.resets === 1 ? "" : "s"}`);
      if (d.pauses) because.push(`${d.pauses} long pause${d.pauses === 1 ? "" : "s"}`);
    }
    out.push({ part, delta, because: Array.from(new Set(because)) });
  }
  return out.sort((a, b) => a.delta - b.delta);
}

/** One thing to try next time, aimed at the priority that dropped the most. */
export function tipFor(v: ScoreView): string | null {
  const d = v.score.detail;
  const drops = (Object.keys(v.score.subs) as Priority[])
    .map((p) => ({ p, drop: (v.subAverage[p] ?? 0) - (v.score.subs[p] ?? 0) }))
    .filter((x) => x.drop > 0)
    .sort((a, b) => b.drop - a.drop);
  const p = drops[0]?.p;
  if (!p) return null;
  switch (p) {
    case "fewer-crutch-words":
      if (d.crutch[0]) return `Next time, pause instead of saying “${d.crutch[0].word}”.`;
      if (d.restarts || d.resets) return "Next time, take a breath before you start the sentence instead of restarting it.";
      return PRIORITY_INFO[p].tip;
    case "get-to-the-point":
      return "Next time, say the one sentence you'd keep first, then tell the story.";
    case "pace":
      return d.wpm > PACE_RANGE[1] ? "Next time, slow down on the sentence that matters most." : "Next time, keep the energy up through the middle.";
    case "name-the-feeling":
      return d.vague[0] ? `Next time, swap “${d.vague[0]}” for the actual feeling.` : PRIORITY_INFO[p].tip;
    default:
      return `Next time: ${PRIORITY_INFO[p].tip.charAt(0).toLowerCase()}${PRIORITY_INFO[p].tip.slice(1)}`;
  }
}

/** "6 above your average" / "3 below your average" / "right at your average". */
export function vsAverage(total: number, average: number | null) {
  if (average == null) return "Your first score";
  const d = total - average;
  if (d === 0) return "Right at your average";
  return `${Math.abs(d)} ${d > 0 ? "above" : "below"} your average`;
}

/** The no-numbers version, for "just up or down". */
export function directionText(total: number, average: number | null) {
  if (average == null) return "Your first one. Next time you'll see how it compares.";
  if (total >= average + 3) return "Better than your average";
  if (total <= average - 3) return "Below your average";
  return "About your average";
}
