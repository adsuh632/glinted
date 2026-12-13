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

/** Words in any script ("café", "también", "привет"), lowercased. */
export function words(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{M}\p{N}']+/gu) ?? [];
}

/** Whole-phrase matches. Word edges work for any script, not just a–z. */
export function countPhrase(text: string, phrase: string): number {
  const re = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escapeRegex(phrase.toLowerCase())}(?![\\p{L}\\p{M}\\p{N}])`, "gu");
  return (text.toLowerCase().match(re) ?? []).length;
}

/**
 * Common fillers and check-ins in other languages, counted on top of your own crutch-word
 * list when a conversation is in that language.
 */
export const CRUTCH_BY_LANG: Record<string, string[]> = {
  es: ["o sea", "este", "pues", "bueno", "como que", "¿sabes?", "¿no?", "digamos", "eh"],
  fr: ["euh", "genre", "du coup", "en fait", "tu vois", "quoi", "bah", "voilà"],
  de: ["äh", "ähm", "halt", "also", "sozusagen", "weißt du", "irgendwie", "quasi"],
  pt: ["tipo", "né", "então", "sabe", "aí", "assim", "é"],
  it: ["cioè", "tipo", "allora", "ehm", "praticamente", "sai", "insomma", "boh"],
  nl: ["eh", "dus", "zeg maar", "weet je", "gewoon", "eigenlijk"],
  ja: ["えーと", "えっと", "あの", "なんか", "まあ", "その"],
  ko: ["음", "그", "약간", "뭐", "그니까", "이제"],
  zh: ["那个", "然后", "就是", "嗯", "对吧"],
  hi: ["matlab", "yaani", "na", "haan", "toh", "मतलब", "यानी"],
};

/** Your crutch words, plus that language's common fillers when it isn't English. */
export function crutchListFor(crutchWords: string[], language?: string) {
  const extra = language ? CRUTCH_BY_LANG[language.split("-")[0].toLowerCase()] : undefined;
  return extra ? Array.from(new Set([...crutchWords, ...extra])) : crutchWords;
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
  crutchWordsIn: string[],
  language?: string,
  /** Feelings the AI noticed you naming, for languages the local list doesn't cover. */
  namedFeelings: string[] = [],
): ConversationMetrics {
  const crutchWords = crutchListFor(crutchWordsIn, language);
  const all = sections.map((s) => s.text).join(" ");
  const w = words(all);
  const minutes = Math.max(durationSec, 1) / 60;
  const crutchBySection: ConversationMetrics["crutchBySection"] = {};
  for (const s of sections) crutchBySection[s.label] = countCrutches(s.text, crutchWords);
  const feelingWords = Array.from(
    new Set([...w.filter((x) => FEELING_WORDS.includes(x)), ...namedFeelings.map((x) => x.toLowerCase())]),
  );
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
