import type { ConversationMetrics, Flag, Section } from "./types";

// A small, explainable list. Used to notice when a feeling was actually named.
export const FEELING_WORDS = [
  "afraid", "angry", "annoyed", "anxious", "ashamed", "calm", "confident",
  "confused", "disappointed", "embarrassed", "excited", "exhausted", "frustrated",
  "grateful", "guilty", "happy", "helpless", "hopeful", "hurt", "jealous", "lonely",
  "nervous", "overwhelmed", "panicked", "panicking", "proud", "relieved", "sad",
  "scared", "sheepish", "shocked", "stressed", "stuck", "surprised", "terrified",
  "thrilled", "tired", "uneasy", "upset", "worried", "elated", "drained", "rattled",
];

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z']+/g) ?? [];
}

export function countPhrase(text: string, phrase: string): number {
  const re = new RegExp(`\\b${escapeRegex(phrase.toLowerCase())}\\b`, "g");
  return (text.toLowerCase().match(re) ?? []).length;
}

export function countCrutches(text: string, crutchWords: string[]) {
  const out: Record<string, number> = {};
  for (const w of crutchWords) {
    const n = countPhrase(text, w);
    if (n > 0) out[w] = n;
  }
  return out;
}

/**
 * Time-to-point, estimated without the AI: if a "late-point" flag exists, the
 * point is where that quote starts; otherwise it's the start of the second
 * section (after the setup). Converted to seconds using the speaking rate.
 */
function timeToPoint(sections: Section[], flags: Flag[], wordsPerSec: number) {
  const late = flags.find((f) => f.signal === "late-point");
  let wordsBefore = 0;
  const targetSection = late ? late.sectionIndex : Math.min(1, sections.length - 1);
  for (let i = 0; i < targetSection; i++) wordsBefore += words(sections[i].text).length;
  if (late) wordsBefore += words(sections[late.sectionIndex].text.slice(0, late.start)).length;
  return wordsPerSec > 0 ? Math.round(wordsBefore / wordsPerSec) : 0;
}

export function computeMetrics(
  sections: Section[],
  flags: Flag[],
  durationSec: number,
  crutchWords: string[],
): ConversationMetrics {
  const all = sections.map((s) => s.text).join(" ");
  const w = words(all);
  const minutes = Math.max(durationSec, 1) / 60;
  const crutchBySection: ConversationMetrics["crutchBySection"] = {};
  for (const s of sections) crutchBySection[s.label] = countCrutches(s.text, crutchWords);
  const feelingWords = Array.from(new Set(w.filter((x) => FEELING_WORDS.includes(x))));
  return {
    wordCount: w.length,
    wpm: Math.round(w.length / minutes),
    uniqueRatio: w.length ? Math.round((new Set(w).size / w.length) * 100) / 100 : 0,
    timeToPointSec: timeToPoint(sections, flags, w.length / Math.max(durationSec, 1)),
    crutchCounts: countCrutches(all, crutchWords),
    crutchBySection,
    feelingWords,
  };
}

export function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function formatDay(ts: number, now = Date.now()) {
  const d = new Date(ts);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today.getTime() - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return d.toLocaleDateString(undefined, { weekday: "short" });
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
